import {HttpClientModule} from '@angular/common/http';
import {Component} from '@angular/core';
import {RouterModule} from '@angular/router';
import {LanguageService} from './Services/languageService';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterModule, HttpClientModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})

export class AppComponent {
  title = 'app';

  constructor(private languageService: LanguageService) {
    // Áp dụng ngôn ngữ đã lưu (hoặc mặc định) ngay khi ứng dụng khởi động.
    this.languageService.init();
  }
}
