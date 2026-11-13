// Dải mời cài ứng dụng, nổi ở đáy màn hình — chỉ trên trình duyệt di động.
//
// app.component chỉ dựng nó khi InstallService.showBanner() đúng (điện thoại,
// chưa cài, chưa bị tắt, và cài được), nên máy tính để bàn không bao giờ có.
// position: fixed, không chen vào dòng chảy trang: bố cục bên dưới không xê dịch.

import {Component, ElementRef, ViewChild} from '@angular/core';
import {TranslateModule} from '@ngx-translate/core';
import {InstallService} from '../../../Services/installService';
import {InstallStepsComponent} from '../install-steps/install-steps.component';

@Component({
  selector: 'app-install-banner',
  standalone: true,
  imports: [TranslateModule, InstallStepsComponent],
  templateUrl: './install-banner.component.html',
  styleUrl: './install-banner.component.scss'
})
export class InstallBannerComponent {
  @ViewChild('guide') guide?: ElementRef<HTMLDialogElement>;

  constructor(public install: InstallService) {
  }

  /** Android/Chrome: hộp cài của trình duyệt. iOS: hộp hướng dẫn từng bước. */
  async onInstall(): Promise<void> {
    if (this.install.canPrompt()) {
      await this.install.prompt();
      return;
    }
    const dialog = this.guide?.nativeElement;
    if (dialog && typeof dialog.showModal === 'function') {
      dialog.showModal();
    }
  }

  closeGuide(): void {
    this.guide?.nativeElement.close();
  }

  /** Bấm ra ngoài khung hướng dẫn (vào nền mờ) thì đóng. */
  onGuideClick(event: MouseEvent): void {
    if (event.target === this.guide?.nativeElement) {
      this.closeGuide();
    }
  }

  dismiss(): void {
    this.closeGuide();
    this.install.dismiss();
  }
}
