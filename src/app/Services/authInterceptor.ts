// Bắt lỗi 401: gọi refresh-token rồi gửi lại request cũ; hết đường thì xoá phiên
// và đá về màn đăng nhập.

import {HttpClient, HttpErrorResponse, HttpInterceptorFn} from '@angular/common/http';
import {inject, Injector} from '@angular/core';
import {Router} from '@angular/router';
import {TranslateService} from '@ngx-translate/core';
import {catchError, finalize, map, Observable, shareReplay, switchMap, throwError} from 'rxjs';
import {ToastService} from './toastService';
import {TokenService} from './tokenService';
import {UserService} from './userService';

let refreshInFlight: Observable<string> | null = null;
let redirecting = false;

// 'assets/' phải có mặt: file dịch cũng đi qua HttpClient, mà nó được tải ngay
// trong lúc TranslateService còn đang khởi tạo. Nếu request đó lọt vào đây thì
// dòng inject bên dưới đòi lại chính TranslateService chưa dựng xong, DI báo
// vòng lặp, request hỏng, và toàn bộ giao diện hiện ra dạng key.
// 'auth/logout' phải có mặt: đăng xuất với token đã hết hạn thì backend trả
// 401, và bộ bắt lỗi bên dưới sẽ đi làm mới token rồi đá về màn đăng nhập kèm
// lời than "phiên đã hết hạn" — giữa lúc người dùng đang chủ động thoát ra.
const SKIP_URLS = ['assets/', 'auth/refresh-token', 'auth/login', 'auth/google', 'auth/register', 'auth/logout'];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (SKIP_URLS.some(url => req.url.includes(url))) {
    return next(req);
  }

  const http = inject(HttpClient);
  const router = inject(Router);
  const toast = inject(ToastService);
  // Lấy TranslateService qua Injector, chỉ khi thật sự cần đến câu thông báo.
  // Đòi thẳng bằng inject() ở đây là buộc nó phải dựng xong trước mọi request.
  const injector = inject(Injector);
  const tokenService = new TokenService();

  const goToLogin = (message?: string) => {
    tokenService.clearToken();
    if (redirecting) {
      return;
    }
    redirecting = true;
    toast.warning(message || injector.get(TranslateService).instant('common.sessionExpired'));
    router.navigate(['/login']).then(() => {
      redirecting = false;
    });
  };

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status !== 401) {
        return throwError(() => error);
      }

      // Chưa từng đăng nhập thì để nguyên lỗi cho màn hình tự xử lý. Trang chủ
      // vẫn gọi vài API cần token, đá về login ở đây là khách vãng lai không vào
      // nổi trang chủ.
      const user = tokenService.getUser();
      if (!user) {
        return throwError(() => error);
      }

      if (!user.refreshToken) {
        goToLogin(error.error?.message);
        return throwError(() => error);
      }

      return refreshAccessToken(http).pipe(
        switchMap(accessToken => next(req.clone({
          setHeaders: {Authorization: `Bearer ${accessToken}`}
        }))),
        catchError(refreshError => {
          goToLogin();
          return throwError(() => refreshError);
        })
      );
    })
  );
};

/**
 * Làm mới access token, gộp mọi lời gọi đồng thời vào một lệnh duy nhất.
 * Xuất ra để ChatService dùng chung đúng luồng này khi socket chat báo
 * TOKEN_EXPIRED — không tự gọi refresh-token lần thứ hai song song.
 */
export function refreshAccessToken(http: HttpClient): Observable<string> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  const userService = new UserService(http);

  refreshInFlight = userService.refreshToken().pipe(
    map(response => {
      const accessToken = response.success ? (response.data as {accessToken?: string} | null)?.accessToken : null;
      if (!accessToken) {
        throw new Error('SESSION_EXPIRED');
      }
      return accessToken as string;
    }),
    finalize(() => {
      refreshInFlight = null;
    }),
    shareReplay({bufferSize: 1, refCount: false})
  );

  return refreshInFlight;
}
