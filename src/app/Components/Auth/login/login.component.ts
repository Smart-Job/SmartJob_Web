import {CommonModule} from '@angular/common';
import {HttpClient, HttpClientModule, HttpErrorResponse} from '@angular/common/http';
import {AfterViewInit, Component, ElementRef, Input, NgZone, ViewChild} from '@angular/core';
import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import {Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {GOOGLE_CLIENT_ID} from '../../../app.constants';
import {User} from '../../../Models/user';
import {ResponseBackend} from '../../../Models/response';
import {TokenService} from '../../../Services/tokenService';
import {UserService} from '../../../Services/userService';
import {LanguageSwitcherComponent} from '../../Share/language-switcher/language-switcher.component';
import {ToastService} from '../../../Services/toastService';

// Thư viện Google Identity Services nạp từ CDN trong index.html nên không có
// kiểu TypeScript. Khai báo tạm để trình biên dịch không kêu.
declare const google: any;

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, HttpClientModule, CommonModule, TranslateModule, LanguageSwitcherComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})

export class LoginComponent implements AfterViewInit {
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

  // Ô trống để Google tự vẽ nút của nó vào.
  @ViewChild('googleSlot') googleSlot?: ElementRef<HTMLElement>;

  // Chưa điền Client ID thì ẩn hẳn khối Google đi, đỡ hiện một chỗ trống vô nghĩa.
  googleEnabled: boolean = !GOOGLE_CLIENT_ID.startsWith('__');

  constructor(private http: HttpClient,
              private router: Router,
              private translate: TranslateService,
              private zone: NgZone,
              private toast: ToastService) {
  }

  userService: UserService = new UserService(this.http);

  ngAfterViewInit(): void {
    if (this.googleEnabled) {
      this.renderGoogleButton();
    }
  }

  onSubmit() {
    this.userService.login(this.email, this.password).subscribe(
      (response: any) => {
        this.message = response.message;
        this.code = response.statusCode;
        if (response.success) {
          this.toast.success(response.message);
          this.router.navigate(['/home']);
        } else {
          this.toast.error(response.message);
        }
      },
      (error: HttpErrorResponse) => {
        this.toast.error(
          error.error?.message ?? this.translate.instant('login.failed')
        );
      }
    )
  }

  private renderGoogleButton(retries: number = 20): void {
    if (typeof google === 'undefined' || !google.accounts?.id) {
      if (retries > 0) {
        setTimeout(() => this.renderGoogleButton(retries - 1), 150);
      } else {
        console.warn('Không tải được Google Identity Services.');
      }
      return;
    }

    const slot = this.googleSlot?.nativeElement;
    if (!slot) {
      return;
    }

    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: (response: any) => this.zone.run(() => this.onGoogleCredential(response)),
      cancel_on_tap_outside: true
    });

    const width = Math.min(Math.round(slot.clientWidth) || 336, 400);

    google.accounts.id.renderButton(slot, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      shape: 'pill',
      text: 'continue_with',
      logo_alignment: 'center',
      locale: this.translate.currentLang,
      width
    });
  }

  private onGoogleCredential(response: any): void {
    const googleToken: string | undefined = response?.credential;
    if (!googleToken) {
      this.toast.error(this.translate.instant('login.failed'));
      return;
    }

    this.userService.loginWithGoogle(googleToken).subscribe({
      next: (result: ResponseBackend) => {
        if (result.success) {
          this.toast.success(result.message);
          this.router.navigate(['/home']);
        } else {
          this.toast.error(result.message ?? this.translate.instant('login.failed'));
        }
      },
      error: (error: any) => {
        this.toast.error(error?.error?.message ?? this.translate.instant('login.failed'));
      }
    });
  }
}
