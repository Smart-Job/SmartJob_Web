// Gọi API interviews phía ứng viên: tìm lịch, xem một buổi, nhận lời, từ chối,
// xin đổi giờ, rút lời xin đổi giờ, và lấy giấy vào phòng trực tuyến.
//
// Cả bảy lệnh đều bắt buộc đăng nhập. Sáu lệnh đầu trả về nguyên buổi phỏng vấn
// sau khi đổi, nên làm xong không cần gọi lại để đọc.

import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {InterviewFilter} from '../Models/interview';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
import {compactBody} from './searchBody';
import {TokenService} from './tokenService';

export class InterviewService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  searchInterviews(filter: InterviewFilter): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'interviews/search';
    this.idToken = this.tokenService.getToken();
    // Trường rỗng không gửi: "" ở from/to là lỗi 400, không phải "không lọc".
    return this.http.post<ResponseBackend>(this.apiUrl, compactBody(filter), {headers: buildHeaders(this.idToken)});
  }

  getInterview(id: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'interviews/' + id;
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  /** Nhận lời. Không có thân yêu cầu, nhưng vẫn phải gửi một thân rỗng. */
  confirm(id: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'interviews/' + id + '/confirm';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, {}, {headers: buildHeaders(this.idToken)});
  }

  /** Từ chối. Khác rút đơn ứng tuyển: ở đây lý do là bắt buộc. */
  decline(id: number, reason: string): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'interviews/' + id + '/decline';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, {reason: reason}, {headers: buildHeaders(this.idToken)});
  }

  /**
   * Xin đổi giờ. Gửi lên vài khung giờ để nhà tuyển dụng chọn một.
   *
   * confirmConflict là lời khẳng định "tôi biết giờ này đụng lịch khác, cứ
   * gửi": backend chặn lần gửi đầu nếu thấy trùng, gửi lại với cờ này thì qua.
   */
  askReschedule(id: number, times: string[], reason: string, force: boolean): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'interviews/' + id + '/reschedule-request';
    this.idToken = this.tokenService.getToken();
    const body = {proposedTimes: times, reason: reason, confirmConflict: force};
    return this.http.post<ResponseBackend>(this.apiUrl, body, {headers: buildHeaders(this.idToken)});
  }

  /** Rút lời xin đổi giờ đang chờ trả lời. */
  pullReschedule(id: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'interviews/' + id + '/reschedule-request/withdraw';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, {}, {headers: buildHeaders(this.idToken)});
  }

  /**
   * Xin giấy vào phòng trực tuyến. Trả về mã phòng và token của máy chủ phòng
   * họp, chứ không trả về địa chỉ trang — địa chỉ nằm ở VIDEO_ROOM_URL.
   *
   * Backend ghi lại lúc ứng viên vào phòng và số giây có mặt, nên gọi lệnh này
   * là một hành động được chấm công, không phải mở một liên kết.
   */
  join(id: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'interviews/' + id + '/join';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, {}, {headers: buildHeaders(this.idToken)});
  }
}
