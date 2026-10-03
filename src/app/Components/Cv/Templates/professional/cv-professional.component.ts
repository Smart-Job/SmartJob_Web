// Mẫu CV chuyên nghiệp: cột trái nền màu, cột phải nội dung chính.

import {CommonModule} from '@angular/common';
import {Component, Input} from '@angular/core';
import {TranslateModule} from '@ngx-translate/core';
import {CvData, formatMonth} from '../../../../Models/cv';

@Component({
  selector: 'app-cv-professional',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './cv-professional.component.html',
  styleUrl: './cv-professional.component.scss'
})
export class CvProfessionalComponent {
  @Input({required: true}) cv!: CvData;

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
