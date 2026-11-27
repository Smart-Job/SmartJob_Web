// Gọi API addresses: danh sách tỉnh thành và phường xã.
//
// Lệnh công khai, dùng được cả khi chưa đăng nhập — trang chủ cần nó để đổ ô
// chọn nơi làm việc.

import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {authHeaders} from './apiHeader';

export class AddressService {
  constructor(private http: HttpClient) {
  }

  getProvinces(): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'addresses/provinces', {headers: authHeaders()});
  }

  getWards(provinceCode: number): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'addresses/provinces/' + provinceCode + '/wards', {headers: authHeaders()});
  }
}
