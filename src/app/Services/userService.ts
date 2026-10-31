import {HttpClient} from '@angular/common/http';
import {Observable, tap} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';
import {User} from '../Models/user';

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

  loginWithGoogle(googleToken: string): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'auth/google';
    const googleLoginData = {
      idToken: googleToken
    };
    return this.http.post<ResponseBackend>(this.apiUrl, googleLoginData, {headers: buildHeaders()})
      .pipe(tap(response => {
        if (response.success) {
          this.updateUserData(response.data);
        }
      }));
  }

  updateUserData(data: any): void{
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

  /**
   * Báo backend thu hồi phiên hiện tại. Phải gọi KHI TOKEN CÒN TRONG MÁY: xoá
   * trước rồi gọi thì lệnh đi không kèm token, backend trả 401 và phiên vẫn
   * sống ở phía nó.
   *
   * Lệnh này không tự xoá gì ở máy — nơi gọi quyết định, vì dọn phiên phải xảy
   * ra kể cả khi lệnh hỏng.
   */
  logout(): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'auth/logout';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, {}, {headers: buildHeaders(this.idToken)});
  }

  register(fullName: string, email: string, password: string, confirmPassword: string): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'auth/register';
    const registerData = {
      fullName: fullName,
      email: email,
      password: password,
      confirmPassword: confirmPassword
    };
    return this.http.post<ResponseBackend>(this.apiUrl, registerData, {headers: buildHeaders()});
  }

  getMe(): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'auth/me';
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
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

  changePassword(currentPassword: string, newPassword: string, confirmPassword: string): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'auth/change-password';
    this.idToken = this.tokenService.getToken();
    const changePasswordData = {
      currentPassword: currentPassword,
      newPassword: newPassword,
      confirmPassword: confirmPassword
    };
    return this.http.post<ResponseBackend>(this.apiUrl, changePasswordData, {headers: buildHeaders(this.idToken)});
  }

  getSettings(): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'users/me/settings';
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  updateSettings(language: string): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'users/me/settings';
    this.idToken = this.tokenService.getToken();
    return this.http.patch<ResponseBackend>(this.apiUrl, {language: language}, {headers: buildHeaders(this.idToken)});
  }
}
