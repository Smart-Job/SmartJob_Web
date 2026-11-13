// Thanh tab ở đáy màn hình — CHỈ có trong bản ứng dụng đã cài (standalone).
//
// app.component chỉ dựng thành phần này khi InstallService.standalone() đúng,
// nên tab trình duyệt thường không bao giờ có nó. Không tự giữ dữ liệu gì: đường
// dẫn là các route sẵn có, số tin chưa đọc lấy thẳng từ ChatService như huy
// hiệu trên thanh menu.

import {DOCUMENT} from '@angular/common';
import {Component, DestroyRef, HostListener, Inject, OnInit, inject} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {NavigationEnd, Router, RouterLink, RouterLinkActive} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {filter} from 'rxjs';
import {ChatService} from '../../../Services/chatService';
import {TokenService} from '../../../Services/tokenService';

interface Tab {
  key: string;
  link: string;
  icon: string;
  badge?: boolean;
}

/** Class trên <html> khi thanh tab đang hiện: styles/_standalone.scss chừa chỗ cho nó. */
export const TAB_BAR_CLASS = 'sj-tabs';

/** Những màn làm việc cần trọn màn hình, không có thanh tab. */
function hidesTabBar(url: string): boolean {
  const path = url.split(/[?#]/)[0];
  if (/^\/(login|register)(\/|$)/.test(path) || /^\/cv\/(edit|create)(\/|$)/.test(path)) {
    return true;
  }
  // Đang mở một cuộc trò chuyện: ô soạn tin cần đáy màn hình.
  return path === '/messages' && /[?&]c=[^&]+/.test(url);
}

@Component({
  selector: 'app-tab-bar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, TranslateModule],
  templateUrl: './tab-bar.component.html',
  styleUrl: './tab-bar.component.scss'
})
export class TabBarComponent implements OnInit {

  readonly tabs: Tab[] = [
    {key: 'home', link: '/home', icon: 'M3.5 9 10 3.5 16.5 9v7.5h-4.5v-5H8v5H3.5Z'},
    {key: 'jobs', link: '/jobs', icon: 'M3 6.5h14v10H3Z M7.5 6.5v-2h5v2 M3 11h14'},
    {key: 'applications', link: '/applications', icon: 'M5 2.5h7l3 3v12H5Z M12 2.5v3h3 M7.5 10l1.8 1.8 3.2-3.3'},
    {key: 'messages', link: '/messages', icon: 'M3.5 4.5h13v9h-7l-4 3v-3h-2Z M7 8h6M7 10.8h4', badge: true},
    {key: 'profile', link: '/profile', icon: 'M10 10a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z M3.8 17c.8-3.2 3.3-4.8 6.2-4.8s5.4 1.6 6.2 4.8'}
  ];

  visible = true;
  loggedIn = false;
  private typing = false;
  private readonly tokens = new TokenService();
  private readonly destroyRef = inject(DestroyRef);

  constructor(public chat: ChatService,
              private router: Router,
              @Inject(DOCUMENT) private doc: Document) {
  }

  ngOnInit(): void {
    this.refresh(this.router.url);
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe(e => this.refresh((e as NavigationEnd).urlAfterRedirects));
    this.destroyRef.onDestroy(() => this.doc.documentElement.classList.remove(TAB_BAR_CLASS));
  }

  /**
   * Tab Tài khoản khi chưa đăng nhập dẫn thẳng tới màn đăng nhập — vì thế bản
   * app bỏ được nút Đăng nhập trên đầu trang mà vẫn không mất lối vào.
   */
  linkOf(tab: Tab): string {
    return tab.key === 'profile' && !this.loggedIn ? '/login' : tab.link;
  }

  get badge(): string {
    const count = this.chat.unreadMessages();
    return count > 99 ? '99+' : String(count);
  }

  /**
   * Bàn phím đang mở (đang gõ vào một ô): giấu thanh tab, nếu không trên
   * Android nó sẽ cưỡi lên bàn phím và che mất ô đang gõ.
   */
  @HostListener('document:focusin', ['$event'])
  onFocusIn(event: FocusEvent): void {
    this.typing = isTextField(event.target);
    this.apply();
  }

  @HostListener('document:focusout')
  onFocusOut(): void {
    this.typing = false;
    this.apply();
  }

  private refresh(url: string): void {
    this.loggedIn = this.tokens.isLoggedIn();
    this.visible = !hidesTabBar(url);
    this.apply();
  }

  get shown(): boolean {
    return this.visible && !this.typing;
  }

  private apply(): void {
    this.doc.documentElement.classList.toggle(TAB_BAR_CLASS, this.visible);
  }
}

function isTextField(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) {
    return false;
  }
  if (el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') {
    return true;
  }
  if (el.tagName !== 'INPUT') {
    return false;
  }
  const type = (el as HTMLInputElement).type;
  return !['button', 'checkbox', 'radio', 'submit', 'reset', 'file', 'range', 'color', 'image'].includes(type);
}
