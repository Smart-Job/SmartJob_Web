import {CommonModule} from '@angular/common';
import {HttpClient, HttpClientModule} from '@angular/common/http';
import {Component, Input} from '@angular/core';
import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import {Router} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {Menu} from '../../../Models/menu';
import {MenuService} from '../../../Services/menuService';
import {TokenService} from '../../../Services/tokenService';
import {LanguageSwitcherComponent} from '../language-switcher/language-switcher.component';


/**
 * Thanh menu dùng chung, đặt ở đầu mỗi trang:
 *   <app-menu></app-menu>
 *
 * Menu lấy động từ server. Nếu dự án mới dùng menu tĩnh thì xóa phần ngOnInit
 * và khai báo thẳng mảng `menu` trong code.
 */
@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, HttpClientModule, CommonModule, TranslateModule, LanguageSwitcherComponent],
  templateUrl: './menu.component.html',
  styleUrl: './menu.component.scss'
})
export class MenuComponent {

  @Input() searchText: string = '';
  menu: Menu[] = [];
  code: number = 0;
  message: string = '';
  idToken: string = '';
  tokenService: TokenService = new TokenService();

  constructor(private http: HttpClient, private router: Router) {
  }

  menuService: MenuService = new MenuService(this.http);

  ngOnInit() {
    this.idToken = this.tokenService.getToken();
    this.menuService.getMenu().subscribe(
      (response: any) => {
        this.message = response.message;
        this.code = response.code;
        if (this.code === 1) {
          this.menu = response.object.menu;
        } else {
          console.log(response.message);
        }
      },
      error => {
        console.log("Error: " + error.message);
      }
    )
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
