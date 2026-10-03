import {Component} from '@angular/core';
import {RouterModule} from '@angular/router';
import {MascotComponent} from './Components/Share/mascot/mascot.component';
import {ToastComponent} from './Components/Share/toast/toast.component';
import {LanguageService} from './Services/languageService';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterModule, ToastComponent, MascotComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})

export class AppComponent {
  title = 'app';

  constructor(private languageService: LanguageService) {
    this.languageService.init();
  }
}
