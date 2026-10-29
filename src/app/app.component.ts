import {Component} from '@angular/core';
import {RouterModule} from '@angular/router';
import {AssistantComponent} from './Components/Assistant/assistant/assistant.component';
import {MascotComponent} from './Components/Share/mascot/mascot.component';
import {ToastComponent} from './Components/Share/toast/toast.component';
import {LanguageService} from './Services/languageService';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterModule, ToastComponent, MascotComponent, AssistantComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})

export class AppComponent {
  title = 'app';

  /** Khung trợ lý đang mở hay không. Bấm Jobi là lật cờ này. */
  assistantOpen: boolean = false;

  constructor(private languageService: LanguageService) {
    this.languageService.init();
  }
}
