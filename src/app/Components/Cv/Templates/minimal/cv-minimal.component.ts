// Mẫu CV tối giản: một cột, nhiều khoảng trắng, chia mục bằng gạch kẻ.

import {CommonModule} from '@angular/common';
import {Component, Input} from '@angular/core';
import {TranslateModule} from '@ngx-translate/core';
import {CvData, CvSectionKey, formatMonth, zonesOfTemplate} from '../../../../Models/cv';

@Component({
  selector: 'app-cv-minimal',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './cv-minimal.component.html',
  styleUrl: './cv-minimal.component.scss'
})
export class CvMinimalComponent {
  @Input({required: true}) cv!: CvData;

  /**
   * Thứ tự mục của từng khối, do màn tạo CV truyền vào.
   *
   * Mặc định là đúng thứ tự mẫu vẽ ra, nên mẫu vẫn dựng được khi không ai
   * truyền gì — ví dụ lúc dùng lại mẫu này ở một màn khác.
   */
  @Input() zones: CvSectionKey[][] = zonesOfTemplate('MINIMAL');

  readonly month = formatMonth;
}
