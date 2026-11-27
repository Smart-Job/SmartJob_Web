// Chân trang dùng chung, đặt ở cuối trang: <app-end-page></app-end-page>
//
// Là một thành phần riêng chứ không phải một khối trong trang chủ vì hai lẽ:
// mọi trang đều dùng được, và nhồi vào trang chủ thì bảng kiểu của màn đó vượt
// ngưỡng 10 kB mà Angular đặt cho một thành phần.

import {CommonModule} from '@angular/common';
import {Component} from '@angular/core';
import {RouterLink} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {FACEBOOK_URL, ZALO_URL} from '../../../app.constants';

@Component({
  selector: 'app-end-page',
  standalone: true,
  imports: [CommonModule, TranslateModule, RouterLink],
  templateUrl: './end-page.component.html',
  styleUrl: './end-page.component.scss'
})
export class EndPageComponent {

  readonly facebookUrl: string = FACEBOOK_URL;
  readonly zaloUrl: string = ZALO_URL;

  /** Chưa gắn được địa chỉ nào: chân trang nói thẳng ra thay vì để hai hình chết. */
  get socialSoon(): boolean {
    return !this.facebookUrl && !this.zaloUrl;
  }

  /** Năm cho dòng bản quyền. Viết cứng thì sang tháng Giêng là trang nói sai. */
  readonly year: number = new Date().getFullYear();
}
