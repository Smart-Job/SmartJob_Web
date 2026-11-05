// Gọi API companies: hồ sơ công ty công khai và tin đang tuyển của họ.
//
// Hai lệnh này công khai, không cần đăng nhập; vẫn gửi token khi có để backend
// biết người đang xem là ai.
//
// Công ty không tồn tại, bị xoá hoặc CHƯA XÁC MINH đều trả 404 ở cả hai lệnh —
// nên "không tìm thấy" ở đây không có nghĩa là sai id.

import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';

export class CompanyService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  /**
   * Công ty nổi bật cho trang chủ. `data` là MẢNG, không phải Page.
   *
   * Backend chỉ trả công ty đã xác minh và còn ít nhất một tin mở, đã xếp sẵn
   * theo gói rồi tới số tin mở — FE không xếp lại. `limit` bị kẹp trong 1–20.
   */
  getFeatured(limit: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'companies/featured?limit=' + limit;
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  /**
   * Tìm công ty theo tên. `data` là Page THÔ của Spring (content / totalElements).
   *
   * Khác khối nổi bật: công ty chưa có tin mở VẪN hiện, với openPostCount = 0.
   * Backend chưa tìm được không dấu, nên "cong ty" không khớp "công ty".
   */
  searchCompanies(keyword: string, page: number, size: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'companies/search?keyword=' + encodeURIComponent(keyword)
      + '&page=' + page + '&size=' + size;
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  /** Hồ sơ công khai của một công ty. */
  getCompany(id: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'companies/' + id;
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  /**
   * Tin còn nhận hồ sơ của đúng công ty đó, mới nhất trước.
   *
   * Giống jobService: phần data là Page THÔ của Spring — dùng `content` và
   * `totalElements`, không phải `items` và `totalItems`. `size` tối đa 100.
   */
  getCompanyPosts(id: number, page: number, size: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'companies/' + id + '/posts?page=' + page + '&size=' + size;
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }
}
