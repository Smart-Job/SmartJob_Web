// Gọi API applications: danh sách đơn đã nộp, chi tiết một đơn, CV đã nộp,
// đổi CV, rút đơn và trả lời lời đề nghị làm việc.
//
// Cả bảy lệnh đều bắt buộc đăng nhập; gọi khi chưa có token thì backend trả 401.

import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {ApplicationFilter} from '../Models/application';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
import {compactBody} from './searchBody';
import {TokenService} from './tokenService';

export class ApplicationService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  // Khác posts/search: lệnh này trả về envelope items/totalItems quen thuộc của
  // dự án chứ không phải Page thô của Spring.
  searchApplications(filter: ApplicationFilter): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'applications/search';
    this.idToken = this.tokenService.getToken();
    // Trường rỗng không gửi: "" ở appliedFrom/appliedTo là lỗi 400, không phải "không lọc".
    return this.http.post<ResponseBackend>(this.apiUrl, compactBody(filter), {headers: buildHeaders(this.idToken)});
  }

  // Bản chi tiết có thêm histories và previousApplications, hai thứ danh sách
  // không trả về.
  getApplication(id: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'applications/' + id;
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  // Trả về bản CV đúng như lúc nộp, không phải CV hiện tại trong tài khoản:
  // sửa CV sau khi nộp cũng không làm đổi thứ nhà tuyển dụng đang đọc.
  getApplicationResume(id: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'applications/' + id + '/resume';
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  /**
   * Đổi CV đã nộp. version là số bản của đơn lấy từ lần đọc gần nhất — gửi sai
   * thì backend từ chối thay vì ghi đè, nên phải tải lại đơn rồi làm lại.
   */
  changeResume(id: number, resumeId: number, version: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'applications/' + id + '/resume';
    this.idToken = this.tokenService.getToken();
    const body = {resumeId: resumeId, version: version};
    return this.http.patch<ResponseBackend>(this.apiUrl, body, {headers: buildHeaders(this.idToken)});
  }

  /**
   * Rút đơn. version bắt buộc; lý do thì không, nên không nhập gì là không gửi
   * trường đó đi — gửi chuỗi rỗng chỉ để lại một ô trống trong hồ sơ của đơn.
   */
  withdraw(id: number, reason: string, version: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'applications/' + id + '/withdraw';
    this.idToken = this.tokenService.getToken();
    const body: {version: number; withdrawReason?: string} = {version: version};
    if (reason) {
      body.withdrawReason = reason;
    }
    return this.http.post<ResponseBackend>(this.apiUrl, body, {headers: buildHeaders(this.idToken)});
  }

  /**
   * Chấp nhận lời đề nghị làm việc. Đơn sang HIRED, offer sang ACCEPTED.
   *
   * offerVersion là số bản của OFFER (không phải của đơn), lấy từ lần đọc chi
   * tiết gần nhất. Nhà tuyển dụng vừa sửa đề nghị thì backend trả 409 — tải lại
   * đơn và cho người dùng đọc nội dung mới trước khi bấm lần nữa.
   *
   * Hết hạn (offer.expired) thì lệnh này trả 400; chỉ còn từ chối được.
   */
  acceptOffer(id: number, offerVersion: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'applications/' + id + '/offer/accept';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, {offerVersion: offerVersion},
      {headers: buildHeaders(this.idToken)});
  }

  /**
   * Từ chối lời đề nghị làm việc. Đơn sang REJECTED với lý do
   * CANDIDATE_DECLINED_OFFER, offer sang DECLINED. Từ chối được cả khi đã hết hạn.
   *
   * Như mọi đơn bị từ chối, sau đó phải chờ 14 ngày mới nộp lại tin này được.
   * Lý do không bắt buộc; không nhập gì thì không gửi trường đó đi.
   */
  declineOffer(id: number, offerVersion: number, reason: string): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'applications/' + id + '/offer/decline';
    this.idToken = this.tokenService.getToken();
    const body: {offerVersion: number; reason?: string} = {offerVersion: offerVersion};
    if (reason) {
      body.reason = reason;
    }
    return this.http.post<ResponseBackend>(this.apiUrl, body, {headers: buildHeaders(this.idToken)});
  }
}
