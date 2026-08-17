import {CommonModule} from '@angular/common';
import {HttpClient, HttpClientModule} from '@angular/common/http';
import {Component, Input} from '@angular/core';
import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import {Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {UserService} from '../../../Services/userService';
import {LanguageSwitcherComponent} from '../../Share/language-switcher/language-switcher.component';


@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, HttpClientModule, CommonModule, TranslateModule, LanguageSwitcherComponent],
  templateUrl: './register.component.html',
  styleUrl: './register.component.scss'
})
export class RegisterComponent {
  @Input() name: string = '';
  @Input() email: string = '';
  @Input() address: string = '';
  @Input() password: string = '';
  @Input() rePassword: string = '';
  code: number = 0;
  message: string = '';

  constructor(private http: HttpClient,
              private router: Router,
              private translate: TranslateService) {
  }

  userService: UserService = new UserService(this.http);

  onSubmit() {
    this.userService.register(this.name, this.email, this.address, this.password, this.rePassword).subscribe(
      (response: any) => {
        this.message = response.message;
        this.code = response.code;
        if (this.code === 1) {
          alert(response.message);
          this.router.navigate(['/login']);
        } else {
          alert(response.message);
        }
      },
      (error: any) => {
        alert(error?.error?.message ?? this.translate.instant('register.failed'));
      }
    )
  }
}
