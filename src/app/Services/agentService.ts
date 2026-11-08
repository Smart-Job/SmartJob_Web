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
import {buildHeaders} from './apiHeader';
import {compactBody} from './searchBody';
import {TokenService} from './tokenService';

export class AgentService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  chat(body: AgentChatRequest): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'agent/chat';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, body, {headers: buildHeaders(this.idToken)});
  }

  /** Đoạn chat gần nhất kèm toàn bộ tin nhắn; data là null nếu chưa chat lần nào. */
  getLatestConversation(): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'agent/conversations/latest';
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  /** Danh sách đoạn chat, đoạn vừa nói gần đây nhất lên đầu. */
  searchConversations(page: number, size: number, keyword: string): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'agent/conversations/search';
    this.idToken = this.tokenService.getToken();
    const filter = {
      page: page,
      size: size,
      keyword: keyword
    };
    return this.http.post<ResponseBackend>(this.apiUrl, compactBody(filter), {headers: buildHeaders(this.idToken)});
  }

  getConversation(id: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'agent/conversations/' + id;
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }
}
