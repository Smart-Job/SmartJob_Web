// Gọi nhóm lệnh agent: hỏi trợ lý tìm việc và đọc lại những đoạn đã chat.
//
// chat() công khai, nhưng vẫn gửi token khi có: có token thì backend lưu cuộc
// trò chuyện lại và trả về conversationId. Ba lệnh conversation còn lại BẮT
// BUỘC token — thiếu là 401, và đoạn chat của người khác là 404.
//
// Một lượt chat mất khoảng 9–18 giây vì backend gọi mô hình ngôn ngữ hai lần.

import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {AgentChatRequest} from '../Models/agent';
import {ResponseBackend} from '../Models/response';
import {authHeaders} from './apiHeader';
import {compactBody} from './searchBody';

export class AgentService {
  constructor(private http: HttpClient) {
  }

  chat(body: AgentChatRequest): Observable<ResponseBackend> {
    return this.http.post<ResponseBackend>(API_URL + 'agent/chat', body, {headers: authHeaders()});
  }

  /** Đoạn chat gần nhất kèm toàn bộ tin nhắn; data là null nếu chưa chat lần nào. */
  getLatestConversation(): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'agent/conversations/latest', {headers: authHeaders()});
  }

  /** Danh sách đoạn chat, đoạn vừa nói gần đây nhất lên đầu. */
  searchConversations(page: number, size: number, keyword: string): Observable<ResponseBackend> {
    const filter = {
      page: page,
      size: size,
      keyword: keyword
    };
    return this.http.post<ResponseBackend>(API_URL + 'agent/conversations/search', compactBody(filter), {headers: authHeaders()});
  }

  getConversation(id: number): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'agent/conversations/' + id, {headers: authHeaders()});
  }
}
