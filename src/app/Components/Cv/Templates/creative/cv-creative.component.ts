import {CommonModule} from '@angular/common';
import {Component, Input} from '@angular/core';
import {TranslateModule} from '@ngx-translate/core';
import {CvData, formatMonth} from '../../../../Models/cv';

/** Mẫu nổi bật: dải màu ở đầu trang, kinh nghiệm vẽ theo dạng dòng thời gian. */
@Component({
  selector: 'app-cv-creative',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './cv-creative.component.html',
  styleUrl: './cv-creative.component.scss'
})
export class CvCreativeComponent {
  @Input({required: true}) cv!: CvData;

  readonly month = formatMonth;
}
