// Gọi API addresses: danh sách tỉnh thành và phường xã.
//
// Lệnh công khai, dùng được cả khi chưa đăng nhập — trang chủ cần nó để đổ ô
// chọn nơi làm việc.

import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';

export class AddressService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  getProvinces(): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'addresses/provinces';
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  getWards(provinceCode: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'addresses/provinces/' + provinceCode + '/wards';
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }
}
