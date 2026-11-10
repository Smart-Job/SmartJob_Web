// Màn Tin nhắn: bên trái danh sách cuộc trò chuyện, bên phải nội dung đang chọn.
//
// /messages là hộp thư, /messages?c=7 mở thẳng hội thoại 7. Trên điện thoại
// chỉ còn một khung: chọn một dòng là sang khung tin, nút quay lại về danh sách.
//
// Màn này KHÔNG giữ dữ liệu: mọi thứ nằm ở ChatService (một bản cho cả ứng
// dụng). Rời màn rồi quay lại thì tin vẫn còn, socket vẫn là socket cũ.

import {CommonModule} from '@angular/common';
import {
  Component,
  effect,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  signal,
  untracked,
  ViewChild
} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {Subscription} from 'rxjs';
import {ChatBubble, ChatConversation} from '../../../Models/chat';
import {ChatService} from '../../../Services/chatService';
import {CHAT_MAX_LENGTH, lastSavedSequence} from '../../../Services/chatState';
import {dateKeyInZone, formatDateTimeInZone, formatTimeInZone} from '../../../Services/dateFormat';
import {TokenService} from '../../../Services/tokenService';
import {MenuComponent} from '../../Share/menu/menu.component';

/** Cách đáy bao nhiêu px thì vẫn coi là "đang xem tin cuối". */
const NEAR_BOTTOM_PX = 80;

@Component({
  selector: 'app-messages',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, RouterLink, MenuComponent],
  templateUrl: './messages.component.html',
  styleUrl: './messages.component.scss'
})
export class MessagesComponent implements OnInit, OnDestroy {

  readonly max = CHAT_MAX_LENGTH;
  readonly activeId = signal<number>(0);
  draft: string = '';
  /** Câu đọc cho trình đọc màn hình khi có tin mới của đối tác. */
  announce: string = '';

  tokenService: TokenService = new TokenService();
  readonly isGuest: boolean = !this.tokenService.isLoggedIn();

  @ViewChild('scroller') scroller?: ElementRef<HTMLElement>;
  @ViewChild('composer') composer?: ElementRef<HTMLTextAreaElement>;
  @ViewChild('threadTitle') threadTitle?: ElementRef<HTMLElement>;

  private sub?: Subscription;
  private nearBottom: boolean = true;
  /** Khoảng cách tới đáy trước khi chèn tin cũ lên đầu, để giữ chỗ đang đọc. */
  private restoreFromBottom: number | null = null;
  private lastFirstKey: string = '';
  private lastLastKey: string = '';
  private renderedFor: number = 0;
  private flushQueued: boolean = false;
  /** Dòng vừa rời để quay về danh sách thì trả focus đúng chỗ. */
  private returnFocusTo: number = 0;

  constructor(public chat: ChatService,
              private route: ActivatedRoute,
              private router: Router,
              private host: ElementRef<HTMLElement>,
              private translate: TranslateService) {
    // Mỗi lần danh sách tin của hội thoại đang mở đổi: cuộn cho đúng, rồi xem
    // có nên đánh dấu đã đọc không.
    effect(() => {
      const id = this.activeId();
      const messages = id ? this.chat.thread(id).messages : [];
      untracked(() => this.queueFlush(id, messages));
    });
  }

  ngOnInit(): void {
    if (this.isGuest) {
      return;
    }
    this.chat.sync();
    if (this.chat.inboxState() === 'idle' || this.chat.inboxState() === 'error') {
      this.chat.reloadInbox();
    }
    this.sub = this.route.queryParamMap.subscribe(params => {
      const id = Number(params.get('c') ?? 0);
      const next = Number.isFinite(id) && id > 0 ? id : 0;
      if (next === this.activeId()) {
        return;
      }
      const previous = this.activeId();
      this.activeId.set(next);
      this.draft = '';
      this.announce = '';
      this.nearBottom = true;
      this.restoreFromBottom = null;
      if (next) {
        this.chat.openThread(next);
        // Chuyển focus vào tiêu đề khung tin: người dùng bàn phím và trình đọc
        // màn hình biết ngay mình đang ở cuộc nào.
        setTimeout(() => this.threadTitle?.nativeElement.focus(), 0);
      } else if (previous) {
        this.returnFocusTo = previous;
        setTimeout(() => this.focusRow(this.returnFocusTo), 0);
      }
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  // ---------- Dữ liệu cho template ----------

  get active(): ChatConversation | null {
    const id = this.activeId();
    return id ? this.chat.conversation(id) : null;
  }

  get messages(): ChatBubble[] {
    const id = this.activeId();
    return id ? this.chat.thread(id).messages : [];
  }

  /** Ứng viên thấy tên công ty trước, tên người tuyển dụng sau. */
  title(row: ChatConversation | null): string {
    return row?.companyName || row?.peerName || this.translate.instant('chat.unknownPeer');
  }

  subtitle(row: ChatConversation | null): string {
    return row?.companyName && row.peerName ? row.peerName : '';
  }

  initials(row: ChatConversation): string {
    const words = this.title(row).trim().split(/\s+/).filter(Boolean);
    const first = words[0]?.charAt(0) ?? '?';
    const last = words.length > 1 ? words[words.length - 1].charAt(0) : '';
    return (first + last).toUpperCase();
  }

  isMine(message: {senderId: number}): boolean {
    return message.senderId === this.chat.userId;
  }

  /** Tin của mình đã được đối tác đọc tới. */
  isSeen(message: ChatBubble): boolean {
    const row = this.active;
    return !!row && message.status === 'sent' && this.isMine(message) && message.sequence <= row.peerReadSequence;
  }

  /** Chỉ tin cuối cùng của mình mang dòng trạng thái, cho đỡ rối. */
  isLastMine(index: number): boolean {
    const list = this.messages;
    for (let i = list.length - 1; i >= 0; i--) {
      if (this.isMine(list[i]) && list[i].status === 'sent') {
        return i === index;
      }
    }
    return false;
  }

  lastText(row: ChatConversation): string {
    return row.lastMessage?.content ?? '';
  }

  timeText(value: string | null | undefined): string {
    return formatDateTimeInZone(value);
  }

  /** Hôm nay thì chỉ giờ, ngày khác thì đủ ngày giờ. */
  rowTime(value: string | null | undefined): string {
    if (!value) {
      return '';
    }
    return dateKeyInZone(value) === dateKeyInZone(new Date()) ? formatTimeInZone(value) : formatDateTimeInZone(value);
  }

  unreadText(count: number): string {
    return count > 99 ? '99+' : String(count);
  }

  get trimmedLength(): number {
    return this.draft.trim().length;
  }

  get canSend(): boolean {
    const id = this.activeId();
    const length = this.trimmedLength;
    return !!id && length > 0 && length <= this.max && this.chat.thread(id).state === 'ready';
  }

  get tooLong(): boolean {
    return this.draft.trim().length > this.max;
  }

  trackRow(_: number, row: ChatConversation): number {
    return row.id;
  }

  trackMessage(_: number, row: ChatBubble): string {
    // Bong bóng đang gửi đổi key khi đã lưu; giữ theo clientMessageId để
    // Angular không dựng lại phần tử (và không làm mất focus nút gửi lại).
    return row.clientMessageId || row.key;
  }

  // ---------- Thao tác ----------

  select(row: ChatConversation): void {
    this.router.navigate([], {relativeTo: this.route, queryParams: {c: row.id}});
  }

  back(): void {
    this.router.navigate([], {relativeTo: this.route, queryParams: {}});
  }

  onComposerKey(event: KeyboardEvent): void {
    // Shift+Enter xuống dòng; Enter lúc đang gõ dấu (IME) không phải là gửi.
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) {
      return;
    }
    event.preventDefault();
    this.submit();
  }

  submit(): void {
    const id = this.activeId();
    if (!this.canSend) {
      return;
    }
    if (this.chat.send(id, this.draft)) {
      this.draft = '';
      this.nearBottom = true;
      this.composer?.nativeElement.focus();
    }
  }

  retry(message: ChatBubble): void {
    this.chat.retry(this.activeId(), message.key);
  }

  discard(message: ChatBubble): void {
    this.chat.discard(this.activeId(), message.key);
    this.composer?.nativeElement.focus();
  }

  loadOlder(): void {
    const el = this.scroller?.nativeElement;
    if (el) {
      this.restoreFromBottom = el.scrollHeight - el.scrollTop;
    }
    this.chat.loadOlder(this.activeId());
  }

  retryThread(): void {
    this.chat.loadLatest(this.activeId());
  }

  retrySync(): void {
    this.chat.catchUp(this.activeId());
  }

  onScroll(): void {
    const el = this.scroller?.nativeElement;
    if (!el) {
      return;
    }
    this.nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    // Cuộn tới đầu thì tự tải tin cũ hơn.
    const thread = this.chat.thread(this.activeId());
    if (el.scrollTop < 40 && thread.hasMoreBefore && !thread.loadingOlder && !thread.olderError) {
      this.loadOlder();
    }
    this.maybeMarkRead();
  }

  @HostListener('document:visibilitychange')
  @HostListener('window:focus')
  onVisible(): void {
    this.maybeMarkRead();
  }

  // ---------- Cuộn và đánh dấu đã đọc ----------

  private queueFlush(id: number, messages: ChatBubble[]): void {
    if (this.flushQueued) {
      return;
    }
    this.flushQueued = true;
    // Chờ Angular vẽ xong danh sách mới rồi mới đo chiều cao.
    setTimeout(() => {
      this.flushQueued = false;
      this.flush(this.activeId(), id === this.activeId() ? messages : this.messages);
    }, 0);
  }

  private flush(id: number, messages: ChatBubble[]): void {
    const el = this.scroller?.nativeElement;
    const firstKey = messages[0]?.key ?? '';
    const last = messages[messages.length - 1];
    const lastKey = last?.key ?? '';
    const firstRender = this.renderedFor !== id && messages.length > 0;

    if (el) {
      if (this.restoreFromBottom !== null && firstKey !== this.lastFirstKey) {
        // Tin cũ vừa chèn lên đầu: giữ nguyên dòng đang đọc.
        el.scrollTop = el.scrollHeight - this.restoreFromBottom;
        this.restoreFromBottom = null;
      } else if (firstRender || (lastKey !== this.lastLastKey && (this.nearBottom || (last && this.isMine(last))))) {
        el.scrollTop = el.scrollHeight;
        this.nearBottom = true;
      }
    }
    if (!firstRender && lastKey && lastKey !== this.lastLastKey && last && !this.isMine(last) && last.status === 'sent') {
      this.announce = this.translate.instant('chat.newMessage', {
        name: this.title(this.active),
        text: last.content.length > 140 ? last.content.slice(0, 140) + '…' : last.content
      });
    }
    if (firstRender) {
      this.renderedFor = id;
    }
    this.lastFirstKey = firstKey;
    this.lastLastKey = lastKey;
    this.maybeMarkRead();
  }

  /**
   * Chỉ đánh dấu đã đọc khi người dùng THẬT SỰ nhìn thấy: hội thoại đang mở,
   * tab đang hiện, và khung tin đang ở gần đáy. throughSequence là sequence
   * của tin cuối đã hiển thị.
   */
  private maybeMarkRead(): void {
    const id = this.activeId();
    if (!id || typeof document === 'undefined' || document.visibilityState !== 'visible') {
      return;
    }
    const el = this.scroller?.nativeElement;
    if (!el) {
      return;
    }
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    if (!atBottom) {
      return;
    }
    const through = lastSavedSequence(this.chat.thread(id).messages);
    if (through > 0) {
      this.chat.markRead(id, through);
    }
  }

  private focusRow(id: number): void {
    const row = this.host.nativeElement.querySelector<HTMLElement>(`[data-conv="${id}"]`);
    row?.focus();
  }

  goLogin(): void {
    this.router.navigate(['/login']);
  }
}
