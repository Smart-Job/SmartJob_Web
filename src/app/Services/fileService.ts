// Tải file lên server, trả về đường dẫn xem được.

import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';

export class FileService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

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
