import {HttpClient} from '@angular/common/http';
import {Observable, tap} from 'rxjs';
import {API_URL} from '../app.config';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';
import {User} from '../Models/user';

/**
 * Mẫu service cho dự án mới. Cách dùng trong component giữ nguyên như cũ:
 *   userService: UserService = new UserService(this.http);
 *
 * Copy khối hàm bên dưới để thêm API mới.
 */
export class UserService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  login(email: string, password: string): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'auth/login';
    const loginData = {
      email: email,
      password: password
    };
    return this.http.post<ResponseBackend>(this.apiUrl, loginData, {headers: buildHeaders()})
      .pipe(tap(response => {
        if (response.success) {
          this.updateUserData(response.data);
        }
      }));
  }

  updateUserData(data: any): void{
    // login trả về { accessToken, refreshToken, user }, còn refresh-token chỉ trả
    // token. Nên phần user lấy từ data.user, thiếu thì giữ lại bản đã lưu.
    const stored = this.tokenService.getUser();
    const info: any = data.user ?? stored ?? {};
    const user: User = {
      id: info.id,
      email: info.email,
      fullName: info.fullName,
      role: info.role,
      roleNames: info.roleNames,
      permissions: info.permissions,
      active: info.active,
      emailVerified: info.emailVerified,
      accessToken: data.accessToken ?? stored?.accessToken ?? '',
      refreshToken: data.refreshToken ?? stored?.refreshToken ?? ''
    };
    localStorage.setItem('user', JSON.stringify(user));
  }

  refreshToken(): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'auth/refresh-token';
    const body = {
      refreshToken: this.tokenService.getUser()?.refreshToken ?? ''
    }
    return this.http.post<ResponseBackend>(this.apiUrl, body, {headers: buildHeaders()})
      .pipe(tap(response => {
        if (response.success) {
          this.updateUserData(response.data);
        }
      }));
  }

  register(name: string, email: string, address: string, password: string, rePassword: string): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'register';
    const registerData = {
      name: name,
      email: email,
      address: address,
      password: password,
      rePassword: rePassword
    };
    return this.http.post<ResponseBackend>(this.apiUrl, registerData, {headers: buildHeaders()});
  }

  getCustomerInfo(): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'user/info';
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  editUser(name: string, address: string): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'user';
    this.idToken = this.tokenService.getToken();
    const changeUserData = {
      name: name,
      address: address
    };
    return this.http.put<ResponseBackend>(this.apiUrl, changeUserData, {headers: buildHeaders(this.idToken)});
  }

  changePassword(oldPassword: string, newPassword: string, confirmPassword: string): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'user/change-password';
    this.idToken = this.tokenService.getToken();
    const changePasswordData = {
      oldPassword: oldPassword,
      newPassword: newPassword,
      confirmPassword: confirmPassword
    };
    return this.http.put<ResponseBackend>(this.apiUrl, changePasswordData, {headers: buildHeaders(this.idToken)});
  }
}
