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
import {authHeaders} from './apiHeader';

export class ChatApi {
  constructor(private http: HttpClient) {
  }

  /** Mở hoặc lấy lại hội thoại từ một hồ sơ ứng tuyển (KHÔNG phải mã bài đăng). */
  open(applicationId: number): Observable<ResponseBackend> {
    return this.http.post<ResponseBackend>(API_URL + 'chat/conversations', {applicationId: applicationId},
      {headers: authHeaders()});
  }

  /** Hộp thư: data.items (không phải data.content) cùng hai tổng chưa đọc. */
  inbox(page: number, size: number): Observable<ResponseBackend> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<ResponseBackend>(API_URL + 'chat/conversations', {headers: authHeaders(), params: params});
  }

  /**
   * Lịch sử. Không cursor là 50 tin mới nhất; beforeSequence (>0) tải tin cũ
   * hơn; afterSequence (>=0) tải bù. Không bao giờ gửi cả hai cursor.
   */
  messages(conversationId: number, cursor: {before?: number; after?: number} = {},
           size: number = 50): Observable<ResponseBackend> {
    let params = new HttpParams().set('size', size);
    if (cursor.before != null) {
      params = params.set('beforeSequence', cursor.before);
    } else if (cursor.after != null) {
      params = params.set('afterSequence', cursor.after);
    }
    return this.http.get<ResponseBackend>(API_URL + 'chat/conversations/' + conversationId + '/messages',
      {headers: authHeaders(), params: params});
  }

  send(conversationId: number, clientMessageId: string, content: string): Observable<ResponseBackend> {
    const body = {clientMessageId: clientMessageId, content: content};
    return this.http.post<ResponseBackend>(API_URL + 'chat/conversations/' + conversationId + '/messages', body, {headers: authHeaders()});
  }

  markRead(conversationId: number, throughSequence: number): Observable<ResponseBackend> {
    return this.http.patch<ResponseBackend>(API_URL + 'chat/conversations/' + conversationId + '/read', {throughSequence: throughSequence},
      {headers: authHeaders()});
  }
}
