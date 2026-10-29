// Gọi API agent/chat: hỏi trợ lý tìm việc.
//
// Công khai, nhưng vẫn gửi token khi có — thiếu token mà đính kèm CV thì
// backend trả 401. Một lượt mất khoảng 9–15 giây vì backend gọi LLM hai lần.

import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {AgentChatRequest} from '../Models/agent';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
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
}
