// Thanh menu dùng chung, đặt ở đầu mỗi trang: <app-menu></app-menu>

import {CommonModule} from '@angular/common';
import {Component, HostListener, Input} from '@angular/core';
import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import {Router, RouterLink} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {MenuItem} from '../../../Models/menu';
import {User} from '../../../Models/user';
import {TokenService} from '../../../Services/tokenService';
import {LanguageSwitcherComponent} from '../language-switcher/language-switcher.component';

@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, CommonModule, TranslateModule, LanguageSwitcherComponent, RouterLink],
  templateUrl: './menu.component.html',
  styleUrl: './menu.component.scss'
})
export class MenuComponent {

  @Input() searchText: string = '';

  // Thêm mục mới cho menu chức năng tại đây.
  readonly menu: MenuItem[] = [
    {
      labelKey: 'menu.createCv',
      link: '/cv/create',
      icon: 'M11.5 2.5H6A1.5 1.5 0 0 0 4.5 4v12A1.5 1.5 0 0 0 6 17.5h8a1.5 1.5 0 0 0 1.5-1.5V6.5Z '
        + 'M11.5 2.5v4h4 M10 10v4 M8 12h4'
    }
  ];

  menuOpen: boolean = false;
  userOpen: boolean = false;
  tokenService: TokenService = new TokenService();

  // Đọc một lần chứ không gọi getUser() trong template: template chạy lại mỗi
  // vòng kiểm tra thay đổi, mà mỗi lần gọi là một lần đọc và phân tích
  // localStorage.
  user: User | null = this.tokenService.getUser();

  constructor(private router: Router) {
  }

  /** Hai chữ cái đầu của họ tên, dùng làm ảnh đại diện khi chưa có ảnh thật. */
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

  isLoggedIn() {
    return this.tokenService.isLoggedIn();
  }

  onSearch() {
    console.log('search: ', this.searchText);
  }

  onLogOut() {
    this.tokenService.clearToken();
    if (this.router.url === '/home') {
      window.location.reload();
    } else {
      this.router.navigate(['/home']);
    }
  }
}
