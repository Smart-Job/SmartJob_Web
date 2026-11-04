// Tải file lên server, trả về đường dẫn xem được.

import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';

/**
 * Hạn mức tải tệp, do backend khai. Lấy từ đây chứ không đặt cứng ở FE: đổi
 * cấu hình phía server mà FE vẫn chặn theo con số cũ là chặn oan.
 */
export interface FileLimits {
  maxFileSize: number;
  maxVideoFileSize: number;
  maxTotalFileSize: number;
  allowedDocumentExtensions: string[];
  allowedImageExtensions: string[];
  allowedBusinessRegistrationExtensions: string[];
  allowedVideoExtensions: string[];
}

export class FileService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  /** Cỡ tệp tối đa và danh sách đuôi tệp được nhận, theo từng loại. */
  getLimits(): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'files/limits';
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  upload(file: File, type: string): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'files/upload';
    this.idToken = this.tokenService.getToken();

    const form = new FormData();
    form.append('file', file);
    form.append('type', type);
    return this.http.post<ResponseBackend>(this.apiUrl, form, {headers: buildHeaders(this.idToken)});
  }
}

export function toFileUrl(url: string): string {
  if (!url || /^https?:\/\//i.test(url) || url.startsWith('data:')) {
    return url;
  }
  const origin = API_URL.replace(/\/api\/v1\/?$/, '');
  return origin + (url.startsWith('/') ? url : '/' + url);
}
