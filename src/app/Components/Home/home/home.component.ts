import {CommonModule} from '@angular/common';
import {HttpClient, HttpClientModule} from '@angular/common/http';
import {Component} from '@angular/core';
import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import {Router} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {EndPageComponent} from '../../Share/end-page/end-page.component';
import {MenuComponent} from '../../Share/menu/menu.component';


/**
 * Trang mẫu. Copy nguyên file này để tạo màn hình mới cho dự án:
 * đã có sẵn menu, footer, i18n và chỗ khai báo service.
 */
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, HttpClientModule, CommonModule, TranslateModule, MenuComponent, EndPageComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent {
  code: number = 0;
  message: string = '';

  constructor(private http: HttpClient, private router: Router) {
  }

  ngOnInit() {
    // Gọi API lấy dữ liệu cho màn hình tại đây, ví dụ:
    // this.xxxService.getData().subscribe(
    //   (response: any) => {
    //     this.code = response.code;
    //     if (this.code === 1) { ... } else { console.log(response.message); }
    //   },
    //   error => console.log("Error: " + error.message)
    // );
  }
}
