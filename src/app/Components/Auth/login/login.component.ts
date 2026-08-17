import {CommonModule} from '@angular/common';
import {HttpClient, HttpClientModule} from '@angular/common/http';
import {Component, Input} from '@angular/core';
import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import {Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {User} from '../../../Models/user';
import {TokenService} from '../../../Services/tokenService';
import {UserService} from '../../../Services/userService';
import {LanguageSwitcherComponent} from '../../Share/language-switcher/language-switcher.component';


@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, HttpClientModule, CommonModule, TranslateModule, LanguageSwitcherComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})

export class LoginComponent {
  @Input() email: string = '';
  @Input() password: string = '';
  // Nút con mắt trong ô mật khẩu.
  showPassword: boolean = false;
  code: number = 0;
  message: string = '';
  idToken: string = '';
  roles: string[] = [];
  user: User | null = null;
  tokenService: TokenService = new TokenService();

  constructor(private http: HttpClient,
              private router: Router,
              private translate: TranslateService) {
  }

  userService: UserService = new UserService(this.http);

  onSubmit() {
    this.userService.login(this.email, this.password).subscribe(
      (response: any) => {
        this.message = response.message;
        this.code = response.statusCode;
        if (this.code === 1) {
          alert(response.message);
          this.router.navigate(['/home']);
        } else {
          alert(response.message);
        }
      },
      error => {
        // Thông báo do client tự sinh thì lấy từ file dịch.
        alert(this.translate.instant('login.failed'));
      }
    )
  }
}
