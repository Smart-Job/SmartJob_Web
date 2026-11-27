import {HttpHeaders} from '@angular/common/http';
import {DEFAULT_LANGUAGE} from '../app.constants';
import {LANGUAGE_STORAGE_KEY} from './languageService';
import {TokenService} from './tokenService';

export function buildHeaders(idToken?: string): HttpHeaders {
  const language = localStorage.getItem(LANGUAGE_STORAGE_KEY)?.trim() || DEFAULT_LANGUAGE;

  let headers = new HttpHeaders()
    .set('Accept-Language', language)
    // .set('ngrok-skip-browser-warning', 'true');

  if (idToken) {
    headers = headers.set('Authorization', `Bearer ${idToken}`);
  }

  return headers;
}

/**
 * Header của lệnh cần đăng nhập: ngôn ngữ kèm token của phiên hiện tại.
 *
 * Token đọc lại ở mỗi lần gọi chứ không giữ trong service, nên vừa làm mới
 * token xong là lệnh kế tiếp dùng ngay token mới.
 */
export function authHeaders(): HttpHeaders {
  return buildHeaders(new TokenService().getToken());
}
