// Gọi API home: số liệu và từ khoá trang chủ, nhóm ngành, việc nổi bật.
//
// Cả ba lệnh đều công khai; vẫn gửi token khi có để backend biết người đang
// xem là ai, và để lệnh việc nổi bật chấm điểm được theo CV.

import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {authHeaders} from './apiHeader';

export class HomeService {
  constructor(private http: HttpClient) {
  }

  /** Số liệu, từ khoá tìm nhiều và nhóm ngành có tin — một lệnh cho cả ba. */
  getHome(): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'home', {headers: authHeaders()});
  }

  /** Toàn bộ nhóm ngành, kể cả nhóm đang không có tin nào. */
  getCategories(): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'home/categories', {headers: authHeaders()});
  }

  /**
   * Việc nổi bật. Có resumeId thì backend chấm điểm phù hợp theo CV đó và trả
   * personalized = true; CV phải của chính người gọi, nên lúc đó bắt buộc có
   * token. Không truyền gì thì trả danh sách chung, matchScore rỗng.
   */
  getFeaturedJobs(limit: number, resumeId: number = 0): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'home/featured-jobs?limit=' + limit + (resumeId ? '&resumeId=' + resumeId : ''), {headers: authHeaders()});
  }
}
