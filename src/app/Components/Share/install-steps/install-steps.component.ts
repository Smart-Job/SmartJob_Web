// Các bước cài SmartJob khi trình duyệt không tự mời cài được: Safari trên iOS
// (Chia sẻ → Thêm vào MH chính), hoặc trình duyệt di động khác (menu ⋮).
// Dùng chung cho hộp hướng dẫn của dải mời cài và trang /cai-dat-ung-dung.

import {Component, Input} from '@angular/core';
import {TranslateModule} from '@ngx-translate/core';

export type InstallPlatform = 'ios' | 'other';

@Component({
  selector: 'app-install-steps',
  standalone: true,
  imports: [TranslateModule],
  templateUrl: './install-steps.component.html',
  styleUrl: './install-steps.component.scss'
})
export class InstallStepsComponent {
  @Input() platform: InstallPlatform = 'ios';
}
