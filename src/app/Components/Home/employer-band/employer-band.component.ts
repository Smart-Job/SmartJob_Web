// Mục "Bạn là doanh nghiệp?" trên trang chủ ứng viên: một lối sang ứng dụng
// nhà tuyển dụng. Tách khỏi HomeComponent để style của trang chủ không vượt
// ngân sách 10 kB.

import {Component} from '@angular/core';
import {TranslateModule} from '@ngx-translate/core';
import {EMPLOYER_WEB_URL} from '../../../app.constants';

@Component({
  selector: 'app-employer-band',
  standalone: true,
  imports: [TranslateModule],
  templateUrl: './employer-band.component.html',
  styleUrl: './employer-band.component.scss'
})
export class EmployerBandComponent {
  readonly employerUrl: string = EMPLOYER_WEB_URL;
}
