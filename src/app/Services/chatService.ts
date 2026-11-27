// Chat tuyển dụng của cả ứng dụng: MỘT kết nối WebSocket cho mỗi tab.
//
// PHẢI LÀ SINGLETON như NotificationHub: nó giữ kết nối và hộp thư mà nhiều
// chỗ cùng đọc (huy hiệu trên thanh menu, màn Tin nhắn). Backend chỉ cho mỗi
// tài khoản năm kết nối, nên mỗi màn tự mở một cái là hết suất rất nhanh.
//
// HAI ĐƯỜNG, MỘT SỰ THẬT. Tin nhắn được lưu ở backend; REST là nguồn đầy đủ,
// WebSocket chỉ là đường đi nhanh. Mất kết nối thì chỉ chậm: lúc nối lại sẽ
// tải lại hộp thư và tải bù tin bằng afterSequence. Không bao giờ xoá lịch sử
// đang hiện chỉ vì socket chập chờn hay REST trả lỗi.
//
// Gửi tin và đánh dấu đã đọc đi qua REST. Socket chỉ để AUTH, PING và nhận
// sự kiện; token đi trong khung AUTH, không bao giờ nằm trong địa chỉ.

import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {computed, Inject, Injectable, InjectionToken, Optional, signal} from '@angular/core';
import {TranslateService} from '@ngx-translate/core';
import {timeout, TimeoutError} from 'rxjs';
import {API_URL} from '../app.constants';
import {
  ChatBubble,
  ChatConnectionState,
  ChatConversation,
  ChatFrame,
  ChatInbox,
  ChatMessage,
  ChatMessagePage,
  ChatReadReceipt,
  ChatStopReason,
  ChatThread
} from '../Models/chat';
import {ResponseBackend} from '../Models/response';
import {refreshAccessToken} from './authInterceptor';
import {ChatApi} from './chatApi';
import {
  advancePointer,
  advanceSynced,
  CHAT_MAX_LENGTH,
  chatSocketUrl,
  closeAction,
  lastSavedSequence,
  mergeMessages,
  newClientMessageId,
  nextReadThrough,
  reconnectDelay
} from './chatState';
import {TokenService} from './tokenService';

/** Mở socket. Thay được trong bài thử bằng một WebSocket giả. */
export type ChatSocketFactory = (url: string) => WebSocket;
export const CHAT_SOCKET_FACTORY = new InjectionToken<ChatSocketFactory>('CHAT_SOCKET_FACTORY');

/** Lệnh làm mới token. Mặc định là luồng refresh-token của authInterceptor. */
export type ChatTokenRefresher = () => import('rxjs').Observable<string>;
export const CHAT_TOKEN_REFRESHER = new InjectionToken<ChatTokenRefresher>('CHAT_TOKEN_REFRESHER');

const INBOX_PAGE = 30;
const HISTORY_PAGE = 50;
/** Gửi tin quá thời gian này coi như hỏng; thử lại bằng CÙNG UUID là an toàn. */
export const SEND_TIMEOUT_MS = 15000;
/** Gom các lần tải lại hộp thư khi nhiều sự kiện tới sát nhau. */
const INBOX_DEBOUNCE_MS = 700;
/** Làm mới token quá số lần này trong cửa sổ thời gian là có gì sai: dừng. */
const REFRESH_LIMIT = 3;
const REFRESH_WINDOW_MS = 120000;

const EMPTY_THREAD: ChatThread = {
  messages: [],
  state: 'idle',
  hasMoreBefore: false,
  nextBeforeSequence: null,
  loadingOlder: false,
  olderError: false,
  synced: 0,
  syncError: false
};

@Injectable({providedIn: 'root'})
export class ChatService {

  // ---------- Thứ màn hình đọc ----------

  /** Hộp thư, cập nhật gần nhất trước. */
  readonly conversations = signal<ChatConversation[]>([]);
  readonly unreadMessages = signal<number>(0);
  readonly unreadConversations = signal<number>(0);
  readonly inboxState = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  /** Lần tải lại hộp thư gần nhất hỏng — danh sách cũ vẫn giữ nguyên. */
  readonly inboxError = signal<boolean>(false);
  readonly inboxHasMore = signal<boolean>(false);
  readonly threads = signal<Record<number, ChatThread>>({});
  /** peerId → đang online, từ peerOnline rồi presence.changed. */
  readonly presence = signal<Record<number, boolean>>({});
  readonly connection = signal<ChatConnectionState>('idle');
  readonly stopReason = signal<ChatStopReason>(null);
  /** Tăng mỗi khi có tin mới lưu vào bất kỳ hội thoại nào; màn đang mở nghe nó. */
  readonly messageTick = signal<number>(0);

  readonly connected = computed(() => this.connection() === 'open');

  // ---------- Bên trong ----------

  private readonly api: ChatApi;
  private readonly tokenService = new TokenService();
  private readonly makeSocket: ChatSocketFactory;
  private readonly refresher: ChatTokenRefresher;

  private socket: WebSocket | null = null;
  /** Socket này do chính mình đóng (đăng xuất, đổi tài khoản): không nối lại. */
  private closingOnPurpose = new WeakSet<WebSocket>();
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private inboxTimer: ReturnType<typeof setTimeout> | null = null;
  private attempt: number = 0;
  private refreshing: boolean = false;
  private refreshTimes: number[] = [];
  /** Đã thử làm mới một lần sau khi AUTH bị từ chối; lần nữa thì dừng. */
  private authRetried: boolean = false;
  /** Token đã bị từ chối khi dừng; chỉ nối lại khi token đổi. */
  private blockedToken: string | null = null;
  /** Tài khoản đang giữ kết nối/hộp thư này. */
  private userKey: string | null = null;
  private myId: number = 0;

  private inboxToken: number = 0;
  private inboxPages: number = 1;
  private readInFlight = new Map<number, number>();
  private catching = new Set<number>();
  private catchAgain = new Set<number>();
  private localOrder: number = 0;
  private listening: boolean = false;
  /** Số đời của phiên: tăng ở stop(), mọi câu trả lời của đời cũ bị bỏ. */
  private epoch: number = 0;

  constructor(private http: HttpClient,
              private translate: TranslateService,
              @Optional() @Inject(CHAT_SOCKET_FACTORY) socketFactory: ChatSocketFactory | null,
              @Optional() @Inject(CHAT_TOKEN_REFRESHER) refresher: ChatTokenRefresher | null) {
    this.api = new ChatApi(http);
    this.makeSocket = socketFactory ?? (url => new WebSocket(url));
    this.refresher = refresher ?? (() => refreshAccessToken(this.http));
  }

  /** Địa chỉ socket, suy ra lúc chạy từ API_URL. */
  get socketUrl(): string {
    return chatSocketUrl(API_URL);
  }

  get userId(): number {
    return this.myId || this.tokenService.getUser()?.id || 0;
  }

  // ---------- Vòng đời ----------

  /**
   * Khớp kết nối với phiên đăng nhập hiện tại. Gọi lúc mở app, sau mỗi lần
   * chuyển màn và khi tab khác đổi phiên: chưa đăng nhập thì đóng, đổi tài
   * khoản thì dọn sạch rồi mở lại, cùng tài khoản thì không làm gì.
   */
  sync(): void {
    const user = this.tokenService.getUser();
    if (!user || !this.tokenService.isLoggedIn()) {
      if (this.userKey) {
        this.stop();
      }
      return;
    }
    const key = String(user.id ?? user.email ?? '');
    if (this.userKey && this.userKey !== key) {
      this.stop();
    }
    if (this.userKey === key && (this.socket || this.retryTimer || this.refreshing)) {
      return;
    }
    if (this.connection() === 'stopped' && this.userKey === key && this.blockedToken === user.accessToken) {
      return;
    }
    this.userKey = key;
    this.myId = user.id ?? 0;
    this.listen();
    if (this.inboxState() === 'idle') {
      this.reloadInbox();
    }
    this.connect();
  }

  /** Đăng xuất hoặc đổi tài khoản: đóng socket và quên sạch. */
  stop(): void {
    this.epoch++;
    this.closeSocket();
    this.clearRetry();
    if (this.inboxTimer) {
      clearTimeout(this.inboxTimer);
      this.inboxTimer = null;
    }
    this.unlisten();
    this.conversations.set([]);
    this.unreadMessages.set(0);
    this.unreadConversations.set(0);
    this.inboxState.set('idle');
    this.inboxError.set(false);
    this.inboxHasMore.set(false);
    this.threads.set({});
    this.presence.set({});
    this.connection.set('idle');
    this.stopReason.set(null);
    this.inboxToken++;
    this.inboxPages = 1;
    this.readInFlight.clear();
    this.catching.clear();
    this.catchAgain.clear();
    this.attempt = 0;
    this.refreshing = false;
    this.refreshTimes = [];
    this.authRetried = false;
    this.blockedToken = null;
    this.userKey = null;
    this.myId = 0;
  }

  /** Người dùng bấm "thử kết nối lại" sau khi đã dừng hẳn. */
  reconnectNow(): void {
    this.blockedToken = null;
    this.authRetried = false;
    this.attempt = 0;
    this.clearRetry();
    if (!this.socket) {
      this.connect();
    }
  }

  private connect(): void {
    if (this.socket || this.refreshing) {
      return;
    }
    const user = this.tokenService.getUser();
    if (!user || !this.userKey) {
      return;
    }
    // Access token đã hết hạn ở máy thì làm mới trước, khỏi tốn một vòng
    // AUTH chắc chắn bị từ chối.
    if (this.tokenService.isTokenExpired(user.accessToken)) {
      if (user.refreshToken && !this.tokenService.isTokenExpired(user.refreshToken)) {
        this.refreshThenConnect();
      } else {
        this.halt('session', user.accessToken);
      }
      return;
    }

    this.connection.set(this.attempt > 0 ? 'reconnecting' : 'connecting');
    let ws: WebSocket;
    try {
      ws = this.makeSocket(this.socketUrl);
    } catch {
      this.scheduleRetry();
      return;
    }
    this.socket = ws;
    const token = user.accessToken;

    ws.onopen = () => {
      if (ws !== this.socket) {
        return;
      }
      ws.send(JSON.stringify({type: 'AUTH', token: token}));
    };
    ws.onmessage = (event: MessageEvent) => {
      if (ws !== this.socket) {
        return;
      }
      let frame: ChatFrame;
      try {
        frame = JSON.parse(String(event.data));
      } catch {
        return;
      }
      this.onFrame(ws, frame);
    };
    ws.onerror = () => {
      // onclose luôn tới sau onerror; xử lý tập trung ở đó.
    };
    ws.onclose = (event: CloseEvent) => this.onClose(ws, event, token);
  }

  private onFrame(ws: WebSocket, frame: ChatFrame): void {
    switch (frame?.type) {
      case 'ready':
        this.onReady(ws, frame.data ?? {});
        break;
      case 'message.created':
        this.onMessageSaved(frame.data as ChatMessage);
        break;
      case 'conversation.read':
        this.applyReceipt(frame.data as ChatReadReceipt);
        break;
      case 'presence.changed': {
        const presence = frame.data as {userId?: unknown; online?: unknown} | null;
        this.setPresence(Number(presence?.userId), !!presence?.online);
        break;
      }
      case 'conversation.updated':
        this.scheduleInboxReload();
        break;
      default:
        // pong và error: không cần làm gì.
        break;
    }
  }

  private onReady(ws: WebSocket, data: {userId?: number; heartbeatSeconds?: number}): void {
    this.attempt = 0;
    this.authRetried = false;
    this.blockedToken = null;
    this.stopReason.set(null);
    if (typeof data.userId === 'number') {
      this.myId = data.userId;
    }
    this.connection.set('open');
    this.clearHeartbeat();
    const seconds = Number(data.heartbeatSeconds) > 0 ? Number(data.heartbeatSeconds) : 20;
    this.heartbeat = setInterval(() => {
      if (ws === this.socket && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({type: 'PING'}));
      }
    }, seconds * 1000);

    // Trong lúc mất kết nối có thể đã có tin mới: tải lại hộp thư và tải bù
    // mọi hội thoại đang hiện trên màn.
    this.reloadInbox();
    const threads = this.threads();
    for (const id of Object.keys(threads)) {
      const thread = threads[Number(id)];
      if (thread.state === 'ready') {
        this.catchUp(Number(id));
      } else if (thread.state === 'error') {
        this.loadLatest(Number(id));
      }
    }
  }

  private onClose(ws: WebSocket, event: CloseEvent, token: string): void {
    const intentional = this.closingOnPurpose.has(ws);
    if (ws === this.socket) {
      this.socket = null;
      this.clearHeartbeat();
    } else if (!intentional) {
      return;
    }
    switch (closeAction(event.code, event.reason, intentional)) {
      case 'none':
        return;
      case 'refresh':
        this.refreshThenConnect();
        return;
      case 'reauth':
        // AUTH bị từ chối: token sai hoặc vừa hết hạn đúng lúc. Thử làm mới
        // đúng MỘT lần; vẫn hỏng thì dừng, không lặp vô hạn với token hỏng.
        if (!this.authRetried && this.tokenService.getUser()?.refreshToken) {
          this.authRetried = true;
          this.refreshThenConnect();
        } else {
          this.halt('auth', token);
        }
        return;
      case 'stop-account':
        this.halt('account', token);
        return;
      case 'stop-too-many':
        this.halt('tooMany', token);
        return;
      default:
        this.scheduleRetry();
    }
  }

  /** Dừng hẳn: không nối lại cho tới khi token/tài khoản đổi hoặc người dùng bấm. */
  private halt(reason: ChatStopReason, token: string | null): void {
    this.clearRetry();
    this.blockedToken = token;
    this.stopReason.set(reason);
    this.connection.set('stopped');
  }

  private refreshThenConnect(): void {
    if (this.refreshing) {
      return;
    }
    const now = Date.now();
    this.refreshTimes = this.refreshTimes.filter(at => now - at < REFRESH_WINDOW_MS);
    if (this.refreshTimes.length >= REFRESH_LIMIT) {
      this.halt('session', this.tokenService.getToken());
      return;
    }
    this.refreshTimes.push(now);
    this.refreshing = true;
    this.connection.set('reconnecting');
    const epoch = this.epoch;
    this.refresher().subscribe({
      next: () => {
        if (epoch !== this.epoch) {
          return;
        }
        this.refreshing = false;
        // Token mới thì mở socket MỚI; không gửi AUTH lần hai trên socket cũ.
        this.connect();
      },
      error: () => {
        if (epoch !== this.epoch) {
          return;
        }
        this.refreshing = false;
        this.halt('session', this.tokenService.getToken());
      }
    });
  }

  private scheduleRetry(): void {
    if (this.retryTimer || !this.userKey) {
      return;
    }
    this.connection.set('reconnecting');
    const wait = reconnectDelay(this.attempt);
    this.attempt++;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (this.tokenService.isLoggedIn()) {
        this.connect();
      } else {
        this.stop();
      }
    }, wait);
  }

  private clearRetry(): void {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  private clearHeartbeat(): void {
    if (this.heartbeat) {
      clearInterval(this.heartbeat);
      this.heartbeat = null;
    }
  }

  private closeSocket(): void {
    this.clearHeartbeat();
    const ws = this.socket;
    this.socket = null;
    if (ws) {
      this.closingOnPurpose.add(ws);
      try {
        ws.close(1000, 'logout');
      } catch {
        // Đã đóng rồi.
      }
    }
  }

  // Mạng có lại hoặc tab hiện lên: đang chờ nối lại thì nối luôn.
  private readonly wake = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return;
    }
    if (this.retryTimer && !this.socket) {
      this.clearRetry();
      this.connect();
    }
  };

  private listen(): void {
    if (this.listening || typeof window === 'undefined') {
      return;
    }
    this.listening = true;
    window.addEventListener('online', this.wake);
    document.addEventListener('visibilitychange', this.wake);
  }

  private unlisten(): void {
    if (!this.listening) {
      return;
    }
    this.listening = false;
    window.removeEventListener('online', this.wake);
    document.removeEventListener('visibilitychange', this.wake);
  }

  // ---------- Hộp thư ----------

  conversation(id: number): ChatConversation | null {
    return this.conversations().find(row => row.id === id) ?? null;
  }

  thread(id: number): ChatThread {
    return this.threads()[id] ?? EMPTY_THREAD;
  }

  isOnline(conversation: ChatConversation | null): boolean {
    if (!conversation) {
      return false;
    }
    const known = this.presence()[conversation.peerId];
    return known ?? !!conversation.peerOnline;
  }

  /** Tải lại hộp thư từ trang đầu, đủ số dòng đang hiện. */
  reloadInbox(): void {
    if (this.inboxTimer) {
      clearTimeout(this.inboxTimer);
      this.inboxTimer = null;
    }
    const token = ++this.inboxToken;
    const size = Math.min(100, INBOX_PAGE * this.inboxPages);
    if (this.inboxState() !== 'ready') {
      this.inboxState.set('loading');
    }
    this.api.inbox(0, size).subscribe({
      next: (response: ResponseBackend) => {
        if (token !== this.inboxToken) {
          return;
        }
        const inbox = response?.data as ChatInbox | undefined;
        if (!response?.success || !inbox || !Array.isArray(inbox.items)) {
          this.onInboxError();
          return;
        }
        this.applyInbox(inbox, true);
      },
      error: () => {
        if (token === this.inboxToken) {
          this.onInboxError();
        }
      }
    });
  }

  /** Thêm một trang hội thoại nữa. */
  loadMoreInbox(): void {
    if (!this.inboxHasMore() || this.inboxState() === 'loading') {
      return;
    }
    const token = ++this.inboxToken;
    const page = this.inboxPages;
    this.api.inbox(page, INBOX_PAGE).subscribe({
      next: (response: ResponseBackend) => {
        if (token !== this.inboxToken || !response?.success || !response.data) {
          return;
        }
        this.inboxPages = page + 1;
        this.applyInbox(response.data as ChatInbox, false);
      },
      error: () => {
        if (token === this.inboxToken) {
          this.inboxError.set(true);
        }
      }
    });
  }

  private onInboxError(): void {
    // Lỗi KHÔNG biến thành hộp thư rỗng: danh sách cũ còn nguyên.
    this.inboxError.set(true);
    if (this.inboxState() !== 'ready') {
      this.inboxState.set(this.conversations().length ? 'ready' : 'error');
    }
  }

  private applyInbox(inbox: ChatInbox, fresh: boolean): void {
    const rows = inbox.items ?? [];
    let next: ChatConversation[];
    if (fresh) {
      // Hội thoại vừa mở bằng POST có thể nằm ngoài trang đầu: giữ lại.
      const ids = new Set(rows.map(row => row.id));
      const kept = this.conversations().filter(row => !ids.has(row.id) && this.threads()[row.id]);
      next = [...rows, ...kept];
    } else {
      const ids = new Set(rows.map(row => row.id));
      next = [...this.conversations().filter(row => !ids.has(row.id)), ...rows];
    }
    // Con trỏ đã đọc chỉ tiến: bản hộp thư về trễ không được kéo lùi.
    const before = new Map(this.conversations().map(row => [row.id, row]));
    next = next.map(row => {
      const old = before.get(row.id);
      if (!old) {
        return row;
      }
      return {
        ...row,
        myReadSequence: advancePointer(old.myReadSequence, row.myReadSequence),
        peerReadSequence: advancePointer(old.peerReadSequence, row.peerReadSequence)
      };
    });
    this.conversations.set(next);
    // Danh sách mới có peerOnline mới nhất: bỏ bản presence cũ của họ.
    this.presence.update(map => {
      const copy = {...map};
      for (const row of rows) {
        delete copy[row.peerId];
      }
      return copy;
    });
    if (typeof inbox.unreadMessages === 'number') {
      this.unreadMessages.set(inbox.unreadMessages);
    }
    if (typeof inbox.unreadConversations === 'number') {
      this.unreadConversations.set(inbox.unreadConversations);
    }
    const total = Number(inbox.totalItems ?? next.length);
    this.inboxHasMore.set(next.length < total);
    this.inboxState.set('ready');
    this.inboxError.set(false);
  }

  /** Gom nhiều sự kiện tới sát nhau thành một lần tải lại. */
  scheduleInboxReload(): void {
    if (this.inboxTimer) {
      clearTimeout(this.inboxTimer);
    }
    this.inboxTimer = setTimeout(() => {
      this.inboxTimer = null;
      this.reloadInbox();
    }, INBOX_DEBOUNCE_MS);
  }

  /** Đưa một hội thoại (vừa mở bằng POST) vào hộp thư mà không đợi tải lại. */
  upsertConversation(conversation: ChatConversation): void {
    this.conversations.update(list => {
      const at = list.findIndex(row => row.id === conversation.id);
      if (at < 0) {
        return [conversation, ...list];
      }
      const copy = [...list];
      const old = copy[at];
      copy[at] = {
        ...conversation,
        myReadSequence: advancePointer(old.myReadSequence, conversation.myReadSequence),
        peerReadSequence: advancePointer(old.peerReadSequence, conversation.peerReadSequence)
      };
      return copy;
    });
  }

  /** Mở/lấy lại hội thoại từ hồ sơ ứng tuyển. Lỗi (kể cả 404) để nơi gọi xử lý. */
  openFromApplication(applicationId: number) {
    return this.api.open(applicationId);
  }

  private patchConversation(id: number, patch: (row: ChatConversation) => ChatConversation): void {
    this.conversations.update(list => list.map(row => (row.id === id ? patch(row) : row)));
  }

  private setPresence(userId: number, online: boolean): void {
    if (!userId) {
      return;
    }
    this.presence.update(map => ({...map, [userId]: online}));
    this.conversations.update(list =>
      list.map(row => (row.peerId === userId ? {...row, peerOnline: online} : row)));
  }

  // ---------- Lịch sử ----------

  private setThread(id: number, patch: (thread: ChatThread) => ChatThread): void {
    this.threads.update(map => ({...map, [id]: patch(map[id] ?? EMPTY_THREAD)}));
  }

  /** Mở một hội thoại trên màn: lần đầu thì tải 50 tin mới nhất, sau đó tải bù. */
  openThread(id: number): void {
    const thread = this.threads()[id];
    if (!thread || thread.state === 'idle' || thread.state === 'error') {
      this.loadLatest(id);
    } else if (thread.state === 'ready') {
      this.catchUp(id);
    }
  }

  loadLatest(id: number): void {
    const epoch = this.epoch;
    this.setThread(id, thread => ({...thread, state: thread.messages.length ? thread.state : 'loading', syncError: false}));
    this.api.messages(id, {}, HISTORY_PAGE).subscribe({
      next: (response: ResponseBackend) => {
        if (epoch !== this.epoch) {
          return;
        }
        const page = response?.data as ChatMessagePage | undefined;
        if (!response?.success || !page || !Array.isArray(page.items)) {
          this.onThreadError(id);
          return;
        }
        this.setThread(id, thread => {
          const messages = mergeMessages(thread.messages, page.items);
          const top = lastSavedSequence(toSent(page.items));
          return {
            ...thread,
            messages: messages,
            state: 'ready',
            // Giữ cursor tải tin cũ nếu đã cuộn lên trước đó.
            hasMoreBefore: thread.state === 'ready' ? thread.hasMoreBefore : page.hasMore,
            nextBeforeSequence: thread.state === 'ready' ? thread.nextBeforeSequence : page.nextBeforeSequence,
            synced: advanceSynced(Math.max(thread.synced, top), messages),
            syncError: false
          };
        });
        this.messageTick.update(n => n + 1);
      },
      error: () => {
        if (epoch === this.epoch) {
          this.onThreadError(id);
        }
      }
    });
  }

  private onThreadError(id: number): void {
    // Đã có lịch sử thì giữ nguyên, chỉ báo lỗi; chưa có gì mới là trạng thái lỗi.
    this.setThread(id, thread => thread.messages.length
      ? {...thread, syncError: true}
      : {...thread, state: 'error'});
  }

  /** Cuộn lên đầu: tải trang tin cũ hơn bằng beforeSequence. */
  loadOlder(id: number): void {
    const thread = this.thread(id);
    if (thread.state !== 'ready' || thread.loadingOlder || !thread.hasMoreBefore || !thread.nextBeforeSequence) {
      return;
    }
    const epoch = this.epoch;
    const before = thread.nextBeforeSequence;
    this.setThread(id, row => ({...row, loadingOlder: true, olderError: false}));
    this.api.messages(id, {before: before}, HISTORY_PAGE).subscribe({
      next: (response: ResponseBackend) => {
        if (epoch !== this.epoch) {
          return;
        }
        const page = response?.data as ChatMessagePage | undefined;
        if (!response?.success || !page || !Array.isArray(page.items)) {
          this.setThread(id, row => ({...row, loadingOlder: false, olderError: true}));
          return;
        }
        this.setThread(id, row => ({
          ...row,
          messages: mergeMessages(row.messages, page.items),
          hasMoreBefore: page.hasMore,
          nextBeforeSequence: page.nextBeforeSequence,
          loadingOlder: false
        }));
      },
      error: () => {
        if (epoch === this.epoch) {
          this.setThread(id, row => ({...row, loadingOlder: false, olderError: true}));
        }
      }
    });
  }

  /**
   * Tải bù sau khi nối lại hoặc khi thấy sequence bị hổng: afterSequence từ
   * con trỏ đã đồng bộ, lặp tới hasMore=false. Mỗi hội thoại một vòng lặp.
   */
  catchUp(id: number): void {
    if (this.catching.has(id)) {
      this.catchAgain.add(id);
      return;
    }
    const thread = this.threads()[id];
    if (!thread || thread.state !== 'ready') {
      this.loadLatest(id);
      return;
    }
    this.catching.add(id);
    const epoch = this.epoch;
    const done = (failed: boolean) => {
      if (epoch !== this.epoch) {
        return;
      }
      this.catching.delete(id);
      this.setThread(id, row => ({...row, syncError: failed}));
      if (this.catchAgain.delete(id) && !failed) {
        this.catchUp(id);
      }
    };
    const step = (cursor: number) => {
      this.api.messages(id, {after: cursor}, HISTORY_PAGE).subscribe({
        next: (response: ResponseBackend) => {
          if (epoch !== this.epoch) {
            return;
          }
          const page = response?.data as ChatMessagePage | undefined;
          if (!response?.success || !page || !Array.isArray(page.items)) {
            done(true);
            return;
          }
          const top = Math.max(cursor, lastSavedSequence(toSent(page.items)));
          this.setThread(id, row => {
            const messages = mergeMessages(row.messages, page.items);
            return {...row, messages: messages, synced: advanceSynced(Math.max(row.synced, top), messages)};
          });
          for (const message of page.items) {
            this.touchConversation(message);
          }
          if (page.items.length) {
            this.messageTick.update(n => n + 1);
          }
          const next = page.nextAfterSequence ?? top;
          if (page.hasMore && next > cursor) {
            step(next);
          } else {
            done(false);
          }
        },
        error: () => done(true)
      });
    };
    step(thread.synced);
  }

  // ---------- Tin mới ----------

  /** Một tin đã lưu tới — từ WebSocket hoặc từ câu trả lời của POST. */
  onMessageSaved(message: ChatMessage): void {
    if (!message || typeof message.id !== 'number' || !message.conversationId) {
      return;
    }
    const id = message.conversationId;
    const thread = this.threads()[id];
    if (thread && thread.state !== 'idle') {
      let gap = false;
      this.setThread(id, row => {
        const messages = mergeMessages(row.messages, [message]);
        const synced = advanceSynced(row.synced, messages);
        gap = row.state === 'ready' && message.sequence > synced + 1 && synced < message.sequence;
        return {...row, messages: messages, synced: synced};
      });
      if (gap) {
        this.catchUp(id);
      }
    }
    const known = this.touchConversation(message);
    this.messageTick.update(n => n + 1);
    if (!known || message.senderId !== this.userId) {
      this.scheduleInboxReload();
    }
  }

  /** Cập nhật tin cuối, sequence cuối và số chưa đọc của dòng hội thoại. */
  private touchConversation(message: ChatMessage): boolean {
    const row = this.conversation(message.conversationId);
    if (!row) {
      return false;
    }
    if (message.sequence <= row.lastSequence) {
      return true;
    }
    const fromPeer = message.senderId !== this.userId;
    const countIt = fromPeer && message.sequence > row.myReadSequence;
    if (countIt) {
      this.unreadMessages.update(n => n + 1);
      if (!row.unreadCount) {
        this.unreadConversations.update(n => n + 1);
      }
    }
    const updated: ChatConversation = {
      ...row,
      lastSequence: message.sequence,
      lastMessage: message,
      updatedAt: message.createdAt || row.updatedAt,
      unreadCount: row.unreadCount + (countIt ? 1 : 0)
    };
    // Dòng vừa có tin nhảy lên đầu, như backend sắp theo updatedAt.
    this.conversations.update(list => [updated, ...list.filter(item => item.id !== row.id)]);
    return true;
  }

  // ---------- Gửi ----------

  /** Gửi tin mới. false khi nội dung rỗng sau khi cắt hoặc quá dài. */
  send(conversationId: number, text: string): boolean {
    const content = (text ?? '').trim();
    if (!content || content.length > CHAT_MAX_LENGTH) {
      return false;
    }
    const clientMessageId = newClientMessageId();
    const bubble: ChatBubble = {
      id: 0,
      conversationId: conversationId,
      sequence: 0,
      senderId: this.userId,
      clientMessageId: clientMessageId,
      content: content,
      createdAt: new Date().toISOString(),
      status: 'pending',
      key: 'c' + clientMessageId,
      localOrder: ++this.localOrder
    };
    this.setThread(conversationId, thread => ({...thread, messages: [...thread.messages, bubble]}));
    this.messageTick.update(n => n + 1);
    this.post(conversationId, bubble);
    return true;
  }

  /** Thử lại tin hỏng: CÙNG clientMessageId và CÙNG nội dung. */
  retry(conversationId: number, key: string): void {
    const bubble = this.thread(conversationId).messages.find(row => row.key === key);
    if (!bubble || bubble.status !== 'failed') {
      return;
    }
    this.setLocal(conversationId, key, {status: 'pending', error: undefined});
    this.post(conversationId, bubble);
  }

  /** Bỏ một tin chưa gửi được. */
  discard(conversationId: number, key: string): void {
    this.setThread(conversationId, thread => ({
      ...thread,
      messages: thread.messages.filter(row => row.key !== key || row.status === 'sent')
    }));
  }

  private post(conversationId: number, bubble: ChatBubble): void {
    const epoch = this.epoch;
    this.api.send(conversationId, bubble.clientMessageId, bubble.content)
      .pipe(timeout(SEND_TIMEOUT_MS))
      .subscribe({
        next: (response: ResponseBackend) => {
          if (epoch !== this.epoch) {
            return;
          }
          if (response?.success && response.data) {
            this.onMessageSaved(response.data as ChatMessage);
            return;
          }
          this.setLocal(conversationId, bubble.key, {status: 'rejected', error: response?.message});
        },
        error: (error: unknown) => {
          if (epoch !== this.epoch) {
            return;
          }
          const status = error instanceof HttpErrorResponse ? error.status : -1;
          if (error instanceof TimeoutError || status === 0 || status >= 500 || status === -1) {
            // Có thể backend đã lưu rồi: thử lại bằng cùng UUID sẽ trả lại
            // đúng tin đó, còn WebSocket tới sau cũng sẽ thay bong bóng này.
            this.setLocal(conversationId, bubble.key, {status: 'failed'});
            return;
          }
          // 409: UUID đã dùng cho nội dung khác — KHÔNG tự gửi lại bằng key đó.
          const message = status === 409
            ? this.translate.instant('chat.conflict')
            : (error as HttpErrorResponse).error?.message || this.translate.instant('chat.sendRejected');
          this.setLocal(conversationId, bubble.key, {status: 'rejected', error: message});
        }
      });
  }

  private setLocal(conversationId: number, key: string, patch: Partial<ChatBubble>): void {
    this.setThread(conversationId, thread => ({
      ...thread,
      messages: thread.messages.map(row => (row.key === key && row.status !== 'sent' ? {...row, ...patch} : row))
    }));
  }

  // ---------- Đã đọc ----------

  /**
   * Đánh dấu đã đọc tới throughSequence — sequence của tin cuối ĐÃ HIỂN THỊ.
   * Chỉ gọi khi người dùng thật sự nhìn thấy; con trỏ chỉ tiến.
   */
  markRead(conversationId: number, throughSequence: number): void {
    const row = this.conversation(conversationId);
    const current = row?.myReadSequence ?? 0;
    const inFlight = this.readInFlight.get(conversationId) ?? 0;
    const through = nextReadThrough(current, inFlight, throughSequence);
    if (through === null) {
      return;
    }
    this.readInFlight.set(conversationId, through);
    const epoch = this.epoch;
    const release = () => {
      if (this.readInFlight.get(conversationId) === through) {
        this.readInFlight.delete(conversationId);
      }
    };
    this.api.markRead(conversationId, through).subscribe({
      next: (response: ResponseBackend) => {
        release();
        if (epoch === this.epoch && response?.success && response.data) {
          this.applyReceipt(response.data as ChatReadReceipt);
        }
      },
      error: () => release()
    });
  }

  /** conversation.read (từ socket) hoặc câu trả lời của PATCH read. */
  applyReceipt(receipt: ChatReadReceipt): void {
    if (!receipt || !receipt.conversationId) {
      return;
    }
    const row = this.conversation(receipt.conversationId);
    if (!row) {
      this.scheduleInboxReload();
      return;
    }
    if (receipt.readerId === this.userId) {
      // Câu trả lời về trễ của một lần đọc ngắn hơn thì bỏ qua số chưa đọc.
      const stale = receipt.throughSequence < row.myReadSequence;
      const unread = stale ? row.unreadCount : Math.max(0, Number(receipt.unreadCount) || 0);
      const delta = unread - row.unreadCount;
      if (delta) {
        this.unreadMessages.update(n => Math.max(0, n + delta));
      }
      if (row.unreadCount && !unread) {
        this.unreadConversations.update(n => Math.max(0, n - 1));
      } else if (!row.unreadCount && unread) {
        this.unreadConversations.update(n => n + 1);
      }
      this.patchConversation(row.id, item => ({
        ...item,
        myReadSequence: advancePointer(item.myReadSequence, receipt.throughSequence),
        unreadCount: unread
      }));
      this.scheduleInboxReload();
    } else {
      this.patchConversation(row.id, item => ({
        ...item,
        peerReadSequence: advancePointer(item.peerReadSequence, receipt.throughSequence)
      }));
    }
  }
}

function toSent(items: ChatMessage[]): ChatBubble[] {
  return items.map(item => ({...item, status: 'sent', key: ''}));
}
