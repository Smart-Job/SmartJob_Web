import {CommonModule} from '@angular/common';
import {Component, Input} from '@angular/core';
import {TranslateModule} from '@ngx-translate/core';
import {CvData, formatMonth} from '../../../../Models/cv';

/** Mẫu tối giản: một cột, nhiều khoảng trắng, chỉ dùng gạch kẻ để chia mục. */
@Component({
  selector: 'app-cv-minimal',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './cv-minimal.component.html',
  styleUrl: './cv-minimal.component.scss'
})
export class CvMinimalComponent {
  @Input({required: true}) cv!: CvData;

  readonly month = formatMonth;
}
