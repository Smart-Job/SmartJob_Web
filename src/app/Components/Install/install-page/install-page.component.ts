// Trang /cai-dat-ung-dung: giải thích và cài SmartJob như một ứng dụng.
//
// Không có liên kết nào trỏ tới trang này trên web; nó dành để gửi tay (tin
// nhắn, mã QR in ra...). Nội dung đổi theo nền tảng:
//   - đang chạy như ứng dụng: báo đã cài;
//   - trình duyệt mời cài được (Android, Chrome/Edge máy tính): nút Cài đặt;
//   - Safari iOS: các bước Chia sẻ → Thêm vào MH chính;
//   - trình duyệt di động khác: các bước qua menu ⋮;
//   - máy tính: thêm mã QR dẫn tới trang, để mở bằng điện thoại.

import {Component, computed, signal} from '@angular/core';
import {RouterLink} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {InstallService} from '../../../Services/installService';
import {qrMatrix, qrSvgPath} from '../../../Services/qrCode';
import {EndPageComponent} from '../../Share/end-page/end-page.component';
import {InstallStepsComponent} from '../../Share/install-steps/install-steps.component';
import {MenuComponent} from '../../Share/menu/menu.component';

const QUIET = 4;

@Component({
  selector: 'app-install-page',
  standalone: true,
  imports: [TranslateModule, RouterLink, MenuComponent, EndPageComponent, InstallStepsComponent],
  templateUrl: './install-page.component.html',
  styleUrl: './install-page.component.scss'
})
export class InstallPageComponent {

  /** Địa chỉ gốc của trang đang chạy (prod, staging hay máy dev đều đúng). */
  readonly siteUrl: string = window.location.origin + '/';
  readonly qrPath: string;
  readonly qrSize: number;

  readonly justInstalled = signal(false);
  readonly busy = signal(false);

  readonly mode = computed<'app' | 'prompt' | 'ios' | 'other' | 'desktop'>(() => {
    if (this.install.standalone()) {
      return 'app';
    }
    if (this.install.canPrompt()) {
      return 'prompt';
    }
    if (this.install.ios) {
      return 'ios';
    }
    return this.install.mobile ? 'other' : 'desktop';
  });

  constructor(public install: InstallService) {
    const matrix = qrMatrix(this.siteUrl);
    this.qrSize = matrix.length + QUIET * 2;
    this.qrPath = qrSvgPath(matrix, QUIET);
  }

  async onInstall(): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    const outcome = await this.install.prompt();
    this.busy.set(false);
    this.justInstalled.set(outcome === 'accepted');
  }
}
