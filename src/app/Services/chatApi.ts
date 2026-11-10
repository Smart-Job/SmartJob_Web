// Gọi nhóm lệnh chat/conversations: chat tuyển dụng giữa ứng viên và nhà
// tuyển dụng. Năm lệnh, đều bắt buộc token; backend tự suy ra người gửi, người
// đọc từ token nên không bao giờ gửi senderId/readerId lên.
//
// Kết nối WebSocket không nằm ở đây mà ở ChatService: nó là thứ sống dai cần
// được quản vòng đời, còn đây chỉ là các lệnh HTTP.

import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';

export class ChatApi {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  /** Mở hoặc lấy lại hội thoại từ một hồ sơ ứng tuyển (KHÔNG phải mã bài đăng). */
  open(applicationId: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'chat/conversations';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, {applicationId: applicationId},
      {headers: buildHeaders(this.idToken)});
  }

  /** Hộp thư: data.items (không phải data.content) cùng hai tổng chưa đọc. */
  inbox(page: number, size: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'chat/conversations';
    this.idToken = this.tokenService.getToken();
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken), params: params});
  }

  /**
   * Lịch sử. Không cursor là 50 tin mới nhất; beforeSequence (>0) tải tin cũ
   * hơn; afterSequence (>=0) tải bù. Không bao giờ gửi cả hai cursor.
   */
  messages(conversationId: number, cursor: {before?: number; after?: number} = {},
           size: number = 50): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'chat/conversations/' + conversationId + '/messages';
    this.idToken = this.tokenService.getToken();
    let params = new HttpParams().set('size', size);
    if (cursor.before != null) {
      params = params.set('beforeSequence', cursor.before);
    } else if (cursor.after != null) {
      params = params.set('afterSequence', cursor.after);
    }
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken), params: params});
  }

  send(conversationId: number, clientMessageId: string, content: string): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'chat/conversations/' + conversationId + '/messages';
    this.idToken = this.tokenService.getToken();
    const body = {clientMessageId: clientMessageId, content: content};
    return this.http.post<ResponseBackend>(this.apiUrl, body, {headers: buildHeaders(this.idToken)});
  }

  markRead(conversationId: number, throughSequence: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'chat/conversations/' + conversationId + '/read';
    this.idToken = this.tokenService.getToken();
    return this.http.patch<ResponseBackend>(this.apiUrl, {throughSequence: throughSequence},
      {headers: buildHeaders(this.idToken)});
  }
}
