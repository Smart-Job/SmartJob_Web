import {CommonModule} from '@angular/common';
import {HttpClient, HttpClientModule, HttpErrorResponse} from '@angular/common/http';
import {Component, HostListener, Input, OnInit} from '@angular/core';
import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import {Router, RouterLink} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {Menu} from '../../../Models/menu';
import {ResponseBackend} from '../../../Models/response';
import {MenuService} from '../../../Services/menuService';
import {TokenService} from '../../../Services/tokenService';
import {LanguageSwitcherComponent} from '../language-switcher/language-switcher.component';


/**
 * Thanh menu dùng chung, đặt ở đầu mỗi trang:
 *   <app-menu></app-menu>
 *
 * Menu chức năng nằm trong tấm xổ xuống sau nút 3 gạch bên trái logo, gồm các
 * mục cố định của web (Tạo CV...) cộng thêm menu động lấy từ server.
 */
@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, HttpClientModule, CommonModule, TranslateModule, LanguageSwitcherComponent, RouterLink],
  templateUrl: './menu.component.html',
  styleUrl: './menu.component.scss'
})
export class MenuComponent implements OnInit {

  @Input() searchText: string = '';
  menu: Menu[] = [];
  code: number = 0;
  message: string = '';
  idToken: string = '';
  tokenService: TokenService = new TokenService();

  /** Tấm menu chức năng đang mở hay không. */
  menuOpen: boolean = false;

  constructor(private http: HttpClient, private router: Router) {
  }

  menuService: MenuService = new MenuService(this.http);

  ngOnInit() {
    this.idToken = this.tokenService.getToken();
    this.menuService.getMenu().subscribe({
      next: (response: ResponseBackend) => {
        this.message = response.message;
        this.code = response.statusCode;
        if (response.success) {
          this.menu = this.readMenu(response.data);
        } else {
          console.log(response.message);
        }
      },
      error: (error: HttpErrorResponse) => {
        console.log('Error: ' + error.message);
      }
    });
  }

  /**
   * Backend đã đổi vỏ response từ `object` sang `data`. Phần menu có thể nằm
   * thẳng trong `data` hoặc lồng trong `data.menu`; nhận cả hai để không phải
   * sửa lại chỗ này khi backend chốt kiểu trả về.
   */
  private readMenu(data: any): Menu[] {
    if (Array.isArray(data)) {
      return data;
    }
    return Array.isArray(data?.menu) ? data.menu : [];
  }

  /**
   * stopPropagation là bắt buộc: không có nó thì cú bấm này chạy tiếp lên
   * document và closeMenu() bên dưới đóng tấm menu ngay trong cùng một nhịp,
   * nên bấm nút sẽ không bao giờ mở được.
   */
  toggleMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.menuOpen = !this.menuOpen;
  }

  /** Bấm ra ngoài thì đóng. Bấm vào một mục trong menu cũng đóng — đúng ý, vì mục nào cũng là điều hướng. */
  @HostListener('document:click')
  closeMenu(): void {
    this.menuOpen = false;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.menuOpen = false;
  }

  isLoggedIn() {
    return this.tokenService.isLoggedIn();
  }

  // Xử lý khi bấm vào một mục menu. Thêm điều hướng của dự án mới tại đây.
  onClickMenu(menu: Menu) {
    console.log('menu clicked: ', menu.id, menu.name);
  }

  onSearch() {
    // Thay bằng điều hướng tới trang kết quả tìm kiếm của dự án mới.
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
