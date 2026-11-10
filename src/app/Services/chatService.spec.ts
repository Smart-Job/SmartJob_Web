// ChatService với một WebSocket giả và HttpTestingController: không chạm tới
// backend thật, không dùng token thật. Token trong bài thử là JWT tự dựng,
// chữ ký giả, chỉ để TokenService đọc được hạn dùng.

import {HttpRequest, provideHttpClient, withInterceptors} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {TranslateModule} from '@ngx-translate/core';
import {Observable, of, throwError} from 'rxjs';
import {ChatMessage} from '../Models/chat';
import {CHAT_SOCKET_FACTORY, CHAT_TOKEN_REFRESHER, ChatService, SEND_TIMEOUT_MS} from './chatService';

class FakeSocket {
  static readonly OPEN = 1;
  readyState = 0;
  sent: any[] = [];
  closedWith: {code?: number; reason?: string} | null = null;
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;

  constructor(public url: string) {
  }

  send(data: string): void {
    this.sent.push(JSON.parse(data));
  }

  close(code?: number, reason?: string): void {
    this.closedWith = {code, reason};
    this.readyState = 3;
  }

  // ---- điều khiển từ bài thử ----

  open(): void {
    this.readyState = 1;
    this.onopen?.(new Event('open'));
  }

  frame(type: string, data: any): void {
    this.onmessage?.({data: JSON.stringify({type, data})} as MessageEvent);
  }

  ready(userId: number = 42, heartbeatSeconds: number = 20): void {
    this.frame('ready', {userId, heartbeatSeconds, timeoutSeconds: 60});
  }

  serverClose(code: number, reason: string): void {
    this.readyState = 3;
    this.onclose?.({code, reason} as CloseEvent);
  }
}

function fakeJwt(expSeconds: number): string {
  const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encode({alg: 'none'})}.${encode({sub: '42', exp: expSeconds})}.sig`;
}

function login(): void {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  localStorage.setItem('user', JSON.stringify({
    id: 42, email: 'test@example.com', fullName: 'Test', role: 'JOB_SEEKER', roleNames: [], permissions: [],
    active: true, emailVerified: true, accessToken: fakeJwt(exp), refreshToken: fakeJwt(exp + 3600)
  }));
}

const message = (id: number, sequence: number, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id, conversationId: 7, sequence, senderId: 9, clientMessageId: 'srv-' + id,
  content: 'xin chào ' + id, createdAt: '2026-11-10T03:00:00Z', ...extra
});

const conversation = (extra: any = {}) => ({
  id: 7, companyId: 3, companyName: 'Công ty A', sourceApplicationId: 123, peerId: 9, peerName: 'NTD A',
  peerRole: 'EMPLOYER', peerAvatarFileId: null, peerOnline: false, lastSequence: 0, myReadSequence: 0,
  peerReadSequence: 0, unreadCount: 0, lastMessage: null,
  createdAt: '2026-11-10T03:00:00Z', updatedAt: '2026-11-10T03:00:00Z', ...extra
});

const ok = (data: any) => ({success: true, statusCode: 200, message: 'OK', data});

const isInbox = (req: HttpRequest<unknown>) => req.method === 'GET' && /chat\/conversations$/.test(req.url);
const isHistory = (req: HttpRequest<unknown>) => req.method === 'GET' && /chat\/conversations\/7\/messages$/.test(req.url);
const isSend = (req: HttpRequest<unknown>) => req.method === 'POST' && /chat\/conversations\/7\/messages$/.test(req.url);
const isRead = (req: HttpRequest<unknown>) => req.method === 'PATCH' && /chat\/conversations\/7\/read$/.test(req.url);

describe('ChatService', () => {
  let service: ChatService;
  let http: HttpTestingController;
  let sockets: FakeSocket[];
  let refreshCalls: number;
  let refreshResult: () => Observable<string>;

  const last = () => sockets[sockets.length - 1];
  const flushInbox = (items: any[] = [conversation()], extra: any = {}) => {
    http.match(isInbox).forEach(req => req.flush(ok({
      items, page: 0, size: 30, totalItems: items.length, unreadMessages: 0, unreadConversations: 0, ...extra
    })));
  };
  const openThread = (items: ChatMessage[] = []) => {
    service.openThread(7);
    http.expectOne(isHistory).flush(ok({items, hasMore: false, nextBeforeSequence: null, nextAfterSequence: null}));
  };
  const connectReady = () => {
    service.sync();
    last().open();
    last().ready();
    flushInbox();
  };

  beforeEach(() => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date('2026-11-10T03:00:00Z'));
    login();
    sockets = [];
    refreshCalls = 0;
    refreshResult = () => of('new-token');
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [
        provideHttpClient(withInterceptors([])),
        provideHttpClientTesting(),
        {
          provide: CHAT_SOCKET_FACTORY,
          useValue: (url: string) => {
            const socket = new FakeSocket(url);
            sockets.push(socket);
            return socket as unknown as WebSocket;
          }
        },
        {
          provide: CHAT_TOKEN_REFRESHER,
          useValue: () => {
            refreshCalls++;
            return refreshResult();
          }
        }
      ]
    });
    service = TestBed.inject(ChatService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    service.stop();
    jasmine.clock().uninstall();
    localStorage.removeItem('user');
  });

  // ---------- Kết nối ----------

  it('gửi AUTH ngay khi mở, token không nằm trong địa chỉ', () => {
    service.sync();
    expect(sockets.length).toBe(1);
    expect(last().url).toMatch(/^wss?:\/\/[^?]+\/ws\/chat$/);
    expect(last().url).not.toContain('token');
    last().open();
    expect(last().sent[0].type).toBe('AUTH');
    expect(last().sent[0].token).toBe(JSON.parse(localStorage.getItem('user')!).accessToken);
    flushInbox();
  });

  it('gọi sync nhiều lần vẫn chỉ một socket', () => {
    service.sync();
    service.sync();
    service.sync();
    expect(sockets.length).toBe(1);
    flushInbox();
  });

  it('sau ready: PING theo heartbeatSeconds và tải lại hộp thư', () => {
    service.sync();
    flushInbox();
    last().open();
    last().ready(42, 20);
    expect(http.match(isInbox).length).toBe(1);
    expect(service.connection()).toBe('open');
    jasmine.clock().tick(20000);
    jasmine.clock().tick(20000);
    expect(last().sent.filter(frame => frame.type === 'PING').length).toBe(2);
  });

  it('nối lại không làm heartbeat chồng lên nhau', () => {
    connectReady();
    const first = last();
    first.serverClose(1008, 'HEARTBEAT_TIMEOUT');
    jasmine.clock().tick(1000);
    expect(sockets.length).toBe(2);
    last().open();
    last().ready();
    flushInbox();
    jasmine.clock().tick(20000);
    expect(first.sent.filter(frame => frame.type === 'PING').length).toBe(0);
    expect(last().sent.filter(frame => frame.type === 'PING').length).toBe(1);
  });

  it('backoff 1s → 2s → 5s → 10s khi mất kết nối', () => {
    connectReady();
    const waits = [1000, 2000, 5000, 10000, 10000];
    for (const wait of waits) {
      const before = sockets.length;
      last().serverClose(1006, '');
      jasmine.clock().tick(wait - 1);
      expect(sockets.length).toBe(before);
      jasmine.clock().tick(1);
      expect(sockets.length).toBe(before + 1);
    }
  });

  it('TOKEN_EXPIRED: làm mới token rồi mở socket MỚI', () => {
    connectReady();
    const old = last();
    old.serverClose(1008, 'TOKEN_EXPIRED');
    expect(refreshCalls).toBe(1);
    expect(sockets.length).toBe(2);
    expect(last()).not.toBe(old);
    last().open();
    expect(last().sent[0].type).toBe('AUTH');
  });

  it('TOKEN_EXPIRED mà làm mới hỏng thì dừng, không quay vòng', () => {
    refreshResult = () => throwError(() => new Error('SESSION_EXPIRED'));
    connectReady();
    last().serverClose(1008, 'TOKEN_EXPIRED');
    jasmine.clock().tick(60000);
    expect(sockets.length).toBe(1);
    expect(service.connection()).toBe('stopped');
    expect(service.stopReason()).toBe('session');
  });

  it('ACCOUNT_UNAVAILABLE: dừng hẳn', () => {
    connectReady();
    last().serverClose(1008, 'ACCOUNT_UNAVAILABLE');
    jasmine.clock().tick(60000);
    service.sync();
    expect(sockets.length).toBe(1);
    expect(service.stopReason()).toBe('account');
  });

  it('TOO_MANY_CONNECTIONS: dừng hẳn, không mở thêm', () => {
    service.sync();
    flushInbox();
    last().open();
    last().serverClose(1008, 'TOO_MANY_CONNECTIONS');
    jasmine.clock().tick(60000);
    service.sync();
    expect(sockets.length).toBe(1);
    expect(service.stopReason()).toBe('tooMany');
  });

  it('AUTH bị từ chối: làm mới đúng một lần rồi dừng, không lặp với token hỏng', () => {
    service.sync();
    flushInbox();
    last().open();
    last().serverClose(1008, 'INVALID_AUTH_OR_FRAME');
    expect(refreshCalls).toBe(1);
    expect(sockets.length).toBe(2);
    last().open();
    last().serverClose(1008, 'INVALID_AUTH_OR_FRAME');
    jasmine.clock().tick(60000);
    service.sync();
    expect(refreshCalls).toBe(1);
    expect(sockets.length).toBe(2);
    expect(service.stopReason()).toBe('auth');
  });

  it('đăng xuất: đóng socket và không nối lại', () => {
    connectReady();
    const socket = last();
    service.stop();
    expect(socket.closedWith?.code).toBe(1000);
    socket.serverClose(1000, 'logout');
    jasmine.clock().tick(60000);
    expect(sockets.length).toBe(1);
    expect(service.conversations().length).toBe(0);
  });

  // ---------- Tin nhắn ----------

  it('tin về qua POST rồi qua WebSocket chỉ hiện một lần', () => {
    connectReady();
    openThread([message(1, 1)]);
    expect(service.send(7, '  chào anh  ')).toBeTrue();
    const req = http.expectOne(isSend);
    expect(req.request.body.content).toBe('chào anh');
    const saved = message(2, 2, {senderId: 42, clientMessageId: req.request.body.clientMessageId, content: 'chào anh'});
    req.flush(ok(saved));
    last().frame('message.created', saved);
    const list = service.thread(7).messages;
    expect(list.length).toBe(2);
    expect(list.map(row => row.id)).toEqual([1, 2]);
    expect(list[1].status).toBe('sent');
  });

  it('WebSocket tới trước POST cũng không nhân đôi tin', () => {
    connectReady();
    openThread([]);
    service.send(7, 'a');
    const req = http.expectOne(isSend);
    const saved = message(5, 1, {senderId: 42, clientMessageId: req.request.body.clientMessageId, content: 'a'});
    last().frame('message.created', saved);
    req.flush(ok(saved));
    expect(service.thread(7).messages.length).toBe(1);
  });

  it('không gửi nội dung rỗng hoặc quá 4000 ký tự', () => {
    connectReady();
    openThread([]);
    expect(service.send(7, '   \n ')).toBeFalse();
    expect(service.send(7, 'x'.repeat(4001))).toBeFalse();
    http.expectNone(isSend);
  });

  it('mất mạng: giữ bong bóng "hỏng", thử lại bằng CÙNG UUID và nội dung', () => {
    connectReady();
    openThread([]);
    service.send(7, 'thử lại');
    const first = http.expectOne(isSend);
    const uuid = first.request.body.clientMessageId;
    first.error(new ProgressEvent('error'), {status: 0});
    const bubble = service.thread(7).messages[0];
    expect(bubble.status).toBe('failed');

    service.retry(7, bubble.key);
    const second = http.expectOne(isSend);
    expect(second.request.body.clientMessageId).toBe(uuid);
    expect(second.request.body.content).toBe('thử lại');
    second.flush(ok(message(3, 1, {senderId: 42, clientMessageId: uuid, content: 'thử lại'})));
    expect(service.thread(7).messages.length).toBe(1);
    expect(service.thread(7).messages[0].status).toBe('sent');
  });

  it('hết giờ cũng coi là hỏng và thử lại được bằng cùng UUID', () => {
    connectReady();
    openThread([]);
    service.send(7, 'chậm');
    const first = http.expectOne(isSend);
    const uuid = first.request.body.clientMessageId;
    jasmine.clock().tick(SEND_TIMEOUT_MS + 1);
    expect(first.cancelled).toBeTrue();
    const bubble = service.thread(7).messages[0];
    expect(bubble.status).toBe('failed');
    service.retry(7, bubble.key);
    expect(http.expectOne(isSend).request.body.clientMessageId).toBe(uuid);
  });

  it('409 không tự gửi lại', () => {
    connectReady();
    openThread([]);
    service.send(7, 'trùng');
    http.expectOne(isSend).flush({message: 'conflict'}, {status: 409, statusText: 'Conflict'});
    const bubble = service.thread(7).messages[0];
    expect(bubble.status).toBe('rejected');
    service.retry(7, bubble.key);
    jasmine.clock().tick(60000);
    http.expectNone(isSend);
  });

  it('thấy sequence bị hổng thì tải bù bằng afterSequence tới hasMore=false', () => {
    connectReady();
    openThread([message(1, 1), message(2, 2)]);
    last().frame('message.created', message(6, 6));
    const first = http.expectOne(isHistory);
    expect(first.request.params.get('afterSequence')).toBe('2');
    expect(first.request.params.has('beforeSequence')).toBeFalse();
    first.flush(ok({items: [message(3, 3), message(4, 4)], hasMore: true, nextBeforeSequence: null, nextAfterSequence: 4}));
    const second = http.expectOne(isHistory);
    expect(second.request.params.get('afterSequence')).toBe('4');
    second.flush(ok({items: [message(5, 5), message(6, 6)], hasMore: false, nextBeforeSequence: null, nextAfterSequence: 6}));
    expect(service.thread(7).messages.map(row => row.sequence)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(service.thread(7).synced).toBe(6);
  });

  it('nối lại thì tải bù hội thoại đang mở', () => {
    connectReady();
    openThread([message(1, 1)]);
    last().serverClose(1006, '');
    jasmine.clock().tick(1000);
    last().open();
    last().ready();
    flushInbox();
    const req = http.expectOne(isHistory);
    expect(req.request.params.get('afterSequence')).toBe('1');
    req.flush(ok({items: [], hasMore: false, nextBeforeSequence: null, nextAfterSequence: null}));
  });

  it('REST lỗi không xoá hộp thư hay lịch sử đang hiện', () => {
    connectReady();
    openThread([message(1, 1)]);
    service.reloadInbox();
    http.expectOne(isInbox).flush({message: 'boom'}, {status: 500, statusText: 'Server Error'});
    expect(service.conversations().length).toBe(1);
    expect(service.inboxError()).toBeTrue();
    service.loadLatest(7);
    http.expectOne(isHistory).flush({message: 'boom'}, {status: 503, statusText: 'Unavailable'});
    expect(service.thread(7).messages.length).toBe(1);
    expect(service.thread(7).syncError).toBeTrue();
  });

  it('nhiều sự kiện sát nhau chỉ tải lại hộp thư một lần', () => {
    connectReady();
    last().frame('conversation.updated', {conversationId: 7});
    last().frame('conversation.updated', {conversationId: 8});
    last().frame('conversation.updated', {conversationId: 9});
    jasmine.clock().tick(1000);
    expect(http.match(isInbox).length).toBe(1);
  });

  it('tin của đối tác tăng số chưa đọc; tin của mình thì không', () => {
    connectReady();
    last().frame('message.created', message(1, 1, {senderId: 9}));
    expect(service.unreadMessages()).toBe(1);
    expect(service.conversation(7)!.unreadCount).toBe(1);
    last().frame('message.created', message(2, 2, {senderId: 42}));
    expect(service.unreadMessages()).toBe(1);
    // Cùng tin tới lần nữa không đếm thêm.
    last().frame('message.created', message(1, 1, {senderId: 9}));
    expect(service.unreadMessages()).toBe(1);
  });

  // ---------- Đã đọc ----------

  it('con trỏ đã đọc chỉ tiến: không gửi số nhỏ hơn, câu trả lời trễ không kéo lùi', () => {
    service.sync();
    last().open();
    last().ready();
    flushInbox([conversation({lastSequence: 8, unreadCount: 8})], {unreadMessages: 8, unreadConversations: 1});

    service.markRead(7, 8);
    const first = http.expectOne(isRead);
    expect(first.request.body).toEqual({throughSequence: 8});
    // Đang có lệnh tới 8 thì lệnh tới 5 hay 8 không đi nữa.
    service.markRead(7, 5);
    service.markRead(7, 8);
    http.expectNone(isRead);
    first.flush(ok({conversationId: 7, readerId: 42, throughSequence: 8, unreadCount: 0}));
    expect(service.conversation(7)!.myReadSequence).toBe(8);
    expect(service.unreadMessages()).toBe(0);
    expect(service.unreadConversations()).toBe(0);

    // Biên nhận cũ về trễ.
    last().frame('conversation.read', {conversationId: 7, readerId: 42, throughSequence: 3, unreadCount: 5});
    expect(service.conversation(7)!.myReadSequence).toBe(8);
    expect(service.conversation(7)!.unreadCount).toBe(0);

    service.markRead(7, 6);
    http.expectNone(isRead);
  });

  it('đối tác đọc thì cập nhật peerReadSequence, chỉ tiến', () => {
    connectReady();
    last().frame('conversation.read', {conversationId: 7, readerId: 9, throughSequence: 4, unreadCount: 0});
    expect(service.conversation(7)!.peerReadSequence).toBe(4);
    last().frame('conversation.read', {conversationId: 7, readerId: 9, throughSequence: 2, unreadCount: 0});
    expect(service.conversation(7)!.peerReadSequence).toBe(4);
  });

  it('tải hộp thư không bao giờ đánh dấu đã đọc', () => {
    connectReady();
    service.reloadInbox();
    flushInbox([conversation({lastSequence: 3, unreadCount: 3})], {unreadMessages: 3, unreadConversations: 1});
    http.expectNone(isRead);
  });

  it('presence.changed bật chấm xanh của đúng đối tác', () => {
    connectReady();
    last().frame('presence.changed', {userId: 9, online: true});
    expect(service.isOnline(service.conversation(7))).toBeTrue();
    last().frame('presence.changed', {userId: 9, online: false});
    expect(service.isOnline(service.conversation(7))).toBeFalse();
  });
});
