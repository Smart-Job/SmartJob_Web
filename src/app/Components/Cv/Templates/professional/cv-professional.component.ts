// Mẫu CV chuyên nghiệp: cột trái nền màu, cột phải nội dung chính.

import {CommonModule} from '@angular/common';
import {Component, Input} from '@angular/core';
import {TranslateModule} from '@ngx-translate/core';
import {CvData, CvSectionKey, formatMonth, zonesOfTemplate} from '../../../../Models/cv';

@Component({
  selector: 'app-cv-professional',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './cv-professional.component.html',
  styleUrl: './cv-professional.component.scss'
})
export class CvProfessionalComponent {
  @Input({required: true}) cv!: CvData;

  /**
   * Thứ tự mục của từng khối, do màn tạo CV truyền vào.
   *
   * Mặc định là đúng thứ tự mẫu vẽ ra, nên mẫu vẫn dựng được khi không ai
   * truyền gì — ví dụ lúc dùng lại mẫu này ở một màn khác.
   */
  @Input() zones: CvSectionKey[][] = zonesOfTemplate('PROFESSIONAL');

  readonly month = formatMonth;

  get initials(): string {
    const parts = this.cv.basics.fullName.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) {
      return '';
    }
    const first = parts[0].charAt(0);
    const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
    return (first + last).toUpperCase();
  }
}
