// Thanh menu dùng chung, đặt ở đầu mỗi trang: <app-menu></app-menu>

import {CommonModule} from '@angular/common';
import {HttpClient} from '@angular/common/http';
import {Component, HostListener, Input} from '@angular/core';
import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import {Router, RouterLink} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {AGENT_CHAT_STORE_KEY} from '../../../app.constants';
import {MenuItem} from '../../../Models/menu';
import {User} from '../../../Models/user';
import {ChatService} from '../../../Services/chatService';
import {NotificationHub} from '../../../Services/notificationHub';
import {TokenService} from '../../../Services/tokenService';
import {toFileUrl} from '../../../Services/fileService';
import {UserService} from '../../../Services/userService';
import {LanguageSwitcherComponent} from '../language-switcher/language-switcher.component';
import {NotificationBellComponent} from '../notification-bell/notification-bell.component';

@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, CommonModule, TranslateModule, LanguageSwitcherComponent, NotificationBellComponent, RouterLink],
  templateUrl: './menu.component.html',
  styleUrl: './menu.component.scss'
})
export class MenuComponent {

  @Input() searchText: string = '';

  // Thêm mục mới cho menu chức năng tại đây.
  readonly menu: MenuItem[] = [
    {
      labelKey: 'menu.jobs',
      link: '/jobs',
      icon: 'M3.5 6.5h13v10h-13Z M7.5 6.5V4.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2 M3.5 10.5h13'
    },
    {
      labelKey: 'menu.applications',
      link: '/applications',
      icon: 'M4 4.5h12v12H4Z M7 8.5h6 M7 11.5h6 M7 14.5h3'
    },
    {
      labelKey: 'menu.messages',
      link: '/messages',
      icon: 'M3.5 4.5h13v9h-7l-4 3v-3h-2Z M7 8h6 M7 10.8h4',
      badge: 'chat'
    },
    {
      labelKey: 'menu.interviews',
      link: '/interviews',
      icon: 'M3.5 5.5h13v11h-13Z M3.5 8.5h13 M7 3.5v3 M13 3.5v3 M7.5 12h5'
    },
    {
      labelKey: 'menu.myCv',
      link: '/cv/mine',
      icon: 'M5 2.5h7l3 3v12H5Z M12 2.5v3h3 M7.5 9h5 M7.5 12h5'
    },
    {
      labelKey: 'menu.cvTemplates',
      link: '/cv/templates',
      icon: 'M3 3.5h6v6H3Z M11 3.5h6v6h-6Z M3 11.5h6v5H3Z M11 11.5h6v5h-6Z'
    },
    {
      labelKey: 'menu.createCv',
      link: '/cv/create',
      icon: 'M11.5 2.5H6A1.5 1.5 0 0 0 4.5 4v12A1.5 1.5 0 0 0 6 17.5h8a1.5 1.5 0 0 0 1.5-1.5V6.5Z '
        + 'M11.5 2.5v4h4 M10 10v4 M8 12h4'
    }
  ];

  menuOpen: boolean = false;
  userOpen: boolean = false;
  /** Đang thoát ra: chặn bấm lần hai trong lúc chờ backend thu hồi phiên. */
  loggingOut: boolean = false;
  tokenService: TokenService = new TokenService();

  // Đọc một lần chứ không gọi getUser() trong template: template chạy lại mỗi
  // vòng kiểm tra thay đổi, mà mỗi lần gọi là một lần đọc và phân tích
  // localStorage.
  user: User | null = this.tokenService.getUser();

  constructor(private router: Router, private http: HttpClient, private hub: NotificationHub,
              public chat: ChatService) {
  }

  /**
   * Huy hiệu tin nhắn: số TIN chưa đọc (unreadMessages) của cả hộp thư, dùng
   * thống nhất ở mọi chỗ. Quá 99 thì gọn lại.
   */
  get chatBadge(): string {
    const count = this.chat.unreadMessages();
    return count > 99 ? '99+' : String(count);
  }

  userService: UserService = new UserService(this.http);

  /** Hai chữ cái đầu của họ tên, dùng làm ảnh đại diện khi chưa có ảnh thật. */
  /** Ảnh đại diện, hoặc chuỗi rỗng để rơi về hai chữ cái đầu. */
  get avatarUrl(): string {
    const url = this.user?.avatarUrl;
    return url ? toFileUrl(url) : '';
  }

  get initials(): string {
    const parts = (this.user?.fullName ?? '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) {
      return '?';
    }
    const first = parts[0].charAt(0);
    const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
    return (first + last).toUpperCase();
  }

  toggleMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.userOpen = false;
    this.menuOpen = !this.menuOpen;
  }

  toggleUser(event: MouseEvent): void {
    event.stopPropagation();
    this.menuOpen = false;
    this.userOpen = !this.userOpen;
  }

  @HostListener('document:click')
  @HostListener('document:keydown.escape')
  closeMenu(): void {
    this.menuOpen = false;
    this.userOpen = false;
  }

  /**
   * Đã đăng nhập hay chưa — tính MỘT LẦN, không hỏi lại mỗi vòng vẽ.
   *
   * Hỏi lại thì mỗi lần là một lượt đọc localStorage, một JSON.parse cho đối
   * tượng người dùng và tới hai lượt giải mã JWT. Template hỏi vài lần, thanh
   * menu nằm trên mọi màn, và Angular chạy lại biểu thức template ở mỗi vòng
   * change detection — cộng lại thành một khoản phí thường trực cho một câu
   * trả lời không đổi.
   *
   * Thanh menu được dựng lại ở mỗi lần chuyển màn nên giá trị luôn kịp thời;
   * lúc đăng xuất thì tự tay hạ xuống false.
   */
  loggedIn: boolean = this.tokenService.isLoggedIn();

  isLoggedIn(): boolean {
    return this.loggedIn;
  }

  onSearch() {
    this.router.navigate(['/jobs'], {queryParams: {keyword: this.searchText.trim() || null}});
  }

  /**
   * Thoát ra. Gọi backend TRƯỚC khi xoá token, vì lệnh thu hồi phiên cần chính
   * token đó; xoá trước thì lệnh đi tay không và phiên vẫn sống ở phía server.
   *
   * Lệnh hỏng cũng vẫn dọn sạch ở máy: không bao giờ được giữ người dùng lại
   * trong trạng thái đang-đăng-nhập chỉ vì mạng rớt.
   */
  onLogOut() {
    if (this.loggingOut) {
      return;
    }
    this.loggingOut = true;
    this.userService.logout().subscribe({
      next: () => this.finishLogOut(),
      error: () => this.finishLogOut()
    });
  }

  private finishLogOut(): void {
    this.tokenService.clearToken();
    this.loggedIn = false;
    // Dong dong realtime va quen sach hop thu: trang se nap lai ngay sau day,
    // nhung ket noi dang mo thi phai tu bao no thoi di.
    this.hub.stop();
    // Đóng socket chat và quên hộp thư của người vừa thoát.
    this.chat.stop();
    // Hội thoại với trợ lý cũng là chuyện riêng: để lại trên một máy dùng chung
    // là người sau mở khung ra đọc được.
    try {
      sessionStorage.removeItem(AGENT_CHAT_STORE_KEY);
    } catch {
      // Trình duyệt chặn lưu trữ thì vốn chẳng có gì để dọn.
    }
    // Nạp lại cả trang chứ không chỉ chuyển đường dẫn: khung trợ lý sống ngoài
    // router-outlet nên chuyển trang không huỷ nó, và đoạn chat của người vừa
    // thoát sẽ còn nguyên trên màn cho người kế tiếp.
    this.router.navigate(['/home']).then(() => window.location.reload());
  }
}
