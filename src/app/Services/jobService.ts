// Gọi API posts: tìm tin tuyển dụng và lấy một tin.
//
// Hai lệnh này công khai, không cần đăng nhập; vẫn gửi token khi có để backend
// biết người đang xem là ai.

import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {SubmitApplication} from '../Models/application';
import {JobFilter} from '../Models/job';
import {ResponseBackend} from '../Models/response';
import {authHeaders} from './apiHeader';
import {compactBody} from './searchBody';

export class JobService {
  constructor(private http: HttpClient) {
  }

  // Khác các API khác của dự án: phần data ở đây là Page thô của Spring, dùng
  // content và totalElements chứ không phải items và totalItems.
  searchJobs(filter: JobFilter): Observable<ResponseBackend> {
    // Trường rỗng không gửi: backend từ chối "" ở các trường enum như sort, salaryMode.
    return this.http.post<ResponseBackend>(API_URL + 'posts/search', compactBody(filter), {headers: authHeaders()});
  }

  /**
   * Việc làm tương tự với một tin.
   *
   * `data` là MẢNG tin, không phải Page — khác mọi lệnh danh sách khác trong
   * tệp này, nên đừng đi tìm `.content`. `limit` backend kẹp trong 1–12.
   */
  getSimilarJobs(id: number, limit: number): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'posts/' + id + '/similar?limit=' + limit, {headers: authHeaders()});
  }

  getJob(id: number): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'posts/' + id, {headers: authHeaders()});
  }

  // Hai lệnh dưới đây bắt buộc đăng nhập.
  getEligibility(postId: number): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'posts/' + postId + '/apply-eligibility', {headers: authHeaders()});
  }

  apply(postId: number, body: SubmitApplication): Observable<ResponseBackend> {
    return this.http.post<ResponseBackend>(API_URL + 'posts/' + postId + '/applications', body, {headers: authHeaders()});
  }
}
