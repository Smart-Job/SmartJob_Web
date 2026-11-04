// Mẫu CV nổi bật: dải màu đầu trang, kinh nghiệm vẽ theo dòng thời gian.

import {CommonModule} from '@angular/common';
import {Component, Input} from '@angular/core';
import {TranslateModule} from '@ngx-translate/core';
import {CvData, CvSectionKey, formatMonth, zonesOfTemplate} from '../../../../Models/cv';

@Component({
  selector: 'app-cv-creative',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './cv-creative.component.html',
  styleUrl: './cv-creative.component.scss'
})
export class CvCreativeComponent {
  @Input({required: true}) cv!: CvData;

  /**
   * Thứ tự mục của từng khối, do màn tạo CV truyền vào.
   *
   * Mặc định là đúng thứ tự mẫu vẽ ra, nên mẫu vẫn dựng được khi không ai
   * truyền gì — ví dụ lúc dùng lại mẫu này ở một màn khác.
   */
  @Input() zones: CvSectionKey[][] = zonesOfTemplate('CREATIVE');

  readonly month = formatMonth;
}
