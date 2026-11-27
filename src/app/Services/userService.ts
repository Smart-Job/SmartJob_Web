import {HttpClient} from '@angular/common/http';
import {Observable, tap} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {authHeaders, buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';
import {User} from '../Models/user';

/**
 * Thân của PATCH users/me. Mọi trường đều không bắt buộc: thiếu là "giữ
 * nguyên", `null` là "xoá". `fullName` không xoá được.
 */
export interface ProfilePatch {
  fullName?: string;
  phone?: string | null;
  dateOfBirth?: string | null;
  avatarFileId?: number | null;
}

/** Phần data của login/refresh: token nằm ngoài, thông tin người dùng nằm trong `user`. */
interface AuthPayload {
  user?: Partial<User> | null;
  accessToken?: string;
  refreshToken?: string;
}

export class UserService {
  constructor(private http: HttpClient) {
  }

  tokenService: TokenService = new TokenService();

  login(email: string, password: string): Observable<ResponseBackend> {
    const loginData = {
      email: email,
      password: password
    };
    return this.http.post<ResponseBackend>(API_URL + 'auth/login', loginData, {headers: buildHeaders()})
      .pipe(tap(response => {
        if (response.success) {
          this.updateUserData(response.data, 'PASSWORD');
        }
      }));
  }

  loginWithGoogle(googleToken: string): Observable<ResponseBackend> {
    const googleLoginData = {
      idToken: googleToken
    };
    return this.http.post<ResponseBackend>(API_URL + 'auth/google', googleLoginData, {headers: buildHeaders()})
      .pipe(tap(response => {
        if (response.success) {
          this.updateUserData(response.data, 'GOOGLE');
        }
      }));
  }

  updateUserData(payload: unknown, loginMethod?: User['loginMethod']): void{
    const data = (payload ?? {}) as AuthPayload;
    const stored = this.tokenService.getUser();
    const info = (data.user ?? stored ?? {}) as User;
    const user: User = {
      id: info.id,
      email: info.email,
      fullName: info.fullName,
      // Bốn trường hồ sơ cá nhân PHẢI có mặt ở đây. Hàm này dựng đối tượng
      // bằng cách nhặt từng trường, nên trường nào quên là bị vứt đi lặng lẽ —
      // đó đúng là lý do ảnh đại diện có trên máy chủ mà thanh menu không hiện.
      phone: info.phone ?? null,
      dateOfBirth: info.dateOfBirth ?? null,
      avatarFileId: info.avatarFileId ?? null,
      avatarUrl: info.avatarUrl ?? null,
      role: info.role,
      roleNames: info.roleNames,
      permissions: info.permissions,
      active: info.active,
      emailVerified: info.emailVerified,
      // Làm mới token hay sửa hồ sơ không đổi cách đăng nhập của phiên đang chạy.
      loginMethod: loginMethod ?? stored?.loginMethod,
      accessToken: data.accessToken ?? stored?.accessToken ?? '',
      refreshToken: data.refreshToken ?? stored?.refreshToken ?? ''
    };
    localStorage.setItem('user', JSON.stringify(user));
  }

  /**
   * Ghi lại hồ sơ vừa sửa vào bản đang lưu ở máy, giữ nguyên hai token.
   *
   * Thanh menu đọc tên và ảnh từ bản lưu này, không gọi API — nên không gọi
   * hàm này sau khi sửa hồ sơ thì tên/ảnh mới chỉ hiện sau lần đăng nhập sau.
   */
  storeProfile(profile: Partial<User>): void {
    this.updateUserData({user: profile});
  }

  refreshToken(): Observable<ResponseBackend> {
    const body = {
      refreshToken: this.tokenService.getUser()?.refreshToken ?? ''
    }
    return this.http.post<ResponseBackend>(API_URL + 'auth/refresh-token', body, {headers: buildHeaders()})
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
    return this.http.post<ResponseBackend>(API_URL + 'auth/logout', {}, {headers: authHeaders()});
  }

  register(fullName: string, email: string, password: string, confirmPassword: string): Observable<ResponseBackend> {
    const registerData = {
      fullName: fullName,
      email: email,
      password: password,
      confirmPassword: confirmPassword
    };
    return this.http.post<ResponseBackend>(API_URL + 'auth/register', registerData, {headers: buildHeaders()});
  }

  getMe(): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'auth/me', {headers: authHeaders()});
  }

  getCustomerInfo(): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'user/info', {headers: authHeaders()});
  }

  editUser(name: string, address: string): Observable<ResponseBackend> {
    const changeUserData = {
      name: name,
      address: address
    };
    return this.http.put<ResponseBackend>(API_URL + 'user', changeUserData, {headers: authHeaders()});
  }

  changePassword(currentPassword: string, newPassword: string, confirmPassword: string): Observable<ResponseBackend> {
    const changePasswordData = {
      currentPassword: currentPassword,
      newPassword: newPassword,
      confirmPassword: confirmPassword
    };
    return this.http.post<ResponseBackend>(API_URL + 'auth/change-password', changePasswordData, {headers: authHeaders()});
  }

  /**
   * Hồ sơ cá nhân. Khác `getMe()` (auth/me) ở chỗ đây là khu hồ sơ, nhưng hai
   * API trả CÙNG một kiểu — backend nói rõ như vậy.
   */
  getProfile(): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'users/me', {headers: authHeaders()});
  }

  /**
   * Sửa hồ sơ cá nhân.
   *
   * CHỈ những trường có mặt trong `patch` mới đổi; `null` là lệnh XOÁ. Nên
   * người gọi phải dựng đúng tập trường muốn đụng tới, đừng dội nguyên cả biểu
   * mẫu lên — gửi thừa một `phone: null` là xoá mất số điện thoại của người ta.
   */
  updateProfile(patch: ProfilePatch): Observable<ResponseBackend> {
    return this.http.patch<ResponseBackend>(API_URL + 'users/me', patch, {headers: authHeaders()});
  }

  getSettings(): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'users/me/settings', {headers: authHeaders()});
  }

  updateSettings(language: string): Observable<ResponseBackend> {
    return this.http.patch<ResponseBackend>(API_URL + 'users/me/settings', {language: language}, {headers: authHeaders()});
  }
}
