import {Component, HostListener} from '@angular/core';
import {NavigationEnd, Router, RouterModule} from '@angular/router';
import {filter} from 'rxjs';
import {AssistantComponent} from './Components/Assistant/assistant/assistant.component';
import {MascotComponent} from './Components/Share/mascot/mascot.component';
import {InstallBannerComponent} from './Components/Share/install-banner/install-banner.component';
import {TabBarComponent} from './Components/Share/tab-bar/tab-bar.component';
import {ToastComponent} from './Components/Share/toast/toast.component';
import {ChatService} from './Services/chatService';
import {InstallService} from './Services/installService';
import {LanguageService} from './Services/languageService';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterModule, ToastComponent, MascotComponent, AssistantComponent, TabBarComponent,
    InstallBannerComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})

export class AppComponent {
  title = 'app';

  /** Khung trợ lý đang mở hay không. Bấm Jobi là lật cờ này. */
  assistantOpen: boolean = false;

  constructor(private languageService: LanguageService,
              private chat: ChatService,
              public install: InstallService,
              router: Router) {
    this.languageService.init();
    // Chat sống ở cấp ứng dụng: mở ngay khi đã đăng nhập sẵn, và khớp lại sau
    // mỗi lần chuyển màn — đăng nhập xong là một lần chuyển màn, đăng xuất
    // hay đổi tài khoản cũng vậy. Gọi lại khi không có gì đổi thì không tốn gì.
    this.chat.sync();
    router.events.pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => this.chat.sync());
  }

  /** Tab khác đăng nhập, đăng xuất hay đổi tài khoản: khớp lại kết nối chat. */
  @HostListener('window:storage', ['$event'])
  onStorage(event: StorageEvent): void {
    if (event.key === 'user' || event.key === null) {
      this.chat.sync();
    }
  }
}
