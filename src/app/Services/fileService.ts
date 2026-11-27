// Tải file lên server, trả về đường dẫn xem được.

import {HttpClient} from '@angular/common/http';
import {Observable, switchMap, throwError, timer} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {authHeaders} from './apiHeader';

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

  /** Cỡ tệp tối đa và danh sách đuôi tệp được nhận, theo từng loại. */
  getLimits(): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'files/limits', {headers: authHeaders()});
  }

  upload(file: File, type: string): Observable<ResponseBackend> {
    const form = new FormData();
    form.append('file', file);
    form.append('type', type);
    return this.http.post<ResponseBackend>(API_URL + 'files/upload', form, {headers: authHeaders()});
  }

  /**
   * Lấy nội dung một tệp riêng tư. API tải tệp đòi token nên không thể gắn thẳng
   * đường dẫn vào iframe hay thẻ <a>. Trỏ sang máy chủ khác thì không gọi:
   * authInterceptor gắn token vào request nó làm mới, nên không được để token đi
   * ra ngoài API.
   */
  fetchPrivate(filePath: string): Observable<Blob> {
    const url = toFileUrl(filePath);
    if (new URL(url, location.href).origin !== new URL(API_URL, location.href).origin) {
      // Báo lỗi ở nhịp sau: báo ngay là đổi trạng thái màn cha giữa lúc đang kiểm tra thay đổi.
      return timer(0).pipe(switchMap(() => throwError(() => new Error('FILE_OUTSIDE_API'))));
    }
    return this.http.get(url, {headers: authHeaders(), responseType: 'blob'});
  }
}

export function toFileUrl(url: string): string {
  if (!url || /^https?:\/\//i.test(url) || url.startsWith('data:')) {
    return url;
  }
  const origin = API_URL.replace(/\/api\/v1\/?$/, '');
  return origin + (url.startsWith('/') ? url : '/' + url);
}
