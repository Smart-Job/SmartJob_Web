// Gọi API CV: danh mục mẫu, tạo CV mới và lưu nội dung CV.

import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {ResumeContent, ResumeSource} from '../Models/resume';
import {authHeaders} from './apiHeader';
import {compactBody} from './searchBody';

/** Thân yêu cầu của PUT resumes/{id}: nội dung CV kèm HTML đã dựng. */
export interface UpdateResumeRequest extends ResumeContent {
  templateRevisionId: number;
  html: string;
}

/**
 * Bộ lọc thêm của resumes/search. createdFrom gồm đầu mút, createdTo LOẠI TRỪ
 * đầu mút (Instant ISO-8601 có múi giờ) — dựng bằng createdRange() trong searchBody.
 */
export interface ResumeSearchExtra {
  resumeSource?: ResumeSource | null;
  createdFrom?: string | null;
  createdTo?: string | null;
}

export class ResumeService {
  constructor(private http: HttpClient) {
  }

  searchTemplates(page: number, size: number, keyword: string): Observable<ResponseBackend> {
    // active ở đây chỉ để đọc cho rõ ý: với ứng viên backend luôn ép active =
    // true (ResumeCatalogServiceImpl), nên mẫu đã tắt không bao giờ lọt ra.
    const filter = {
      page: page,
      size: size,
      keyword: keyword,
      active: true
    };
    return this.http.post<ResponseBackend>(API_URL + 'resume-templates/search', compactBody(filter), {headers: authHeaders()});
  }

  /**
   * Dựng một CV mới từ tệp người dùng tải lên: backend đọc tệp rồi dùng mô
   * hình ngôn ngữ điền vào các mục. Trả về bản CV đã tạo, cùng dạng với
   * getResume().
   *
   * KHÔNG tự đặt Content-Type. Trình duyệt phải tự ghi, vì nó còn phải kèm
   * chuỗi ngăn (boundary) của multipart — đặt tay là mất chuỗi đó và backend
   * không tách nổi tệp ra khỏi thân yêu cầu.
   *
   * Một lượt mất lâu hơn mọi lệnh khác trong ứng dụng vì có một lượt gọi mô
   * hình ở giữa; nơi gọi phải khoá nút và nói rõ là đang chờ.
   */
  importResume(file: File): Observable<ResponseBackend> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<ResponseBackend>(API_URL + 'resumes/import', form, {headers: authHeaders()});
  }

  // templateRevisionId chứ không phải id của mẫu: CV gắn vào đúng một BẢN của
  // mẫu, nên quản trị viên sửa mẫu về sau cũng không làm xô lệch CV đã tạo.
  createResume(title: string, templateRevisionId: number): Observable<ResponseBackend> {
    const body = {
      title: title,
      templateRevisionId: templateRevisionId
    };
    return this.http.post<ResponseBackend>(API_URL + 'resumes', body, {headers: authHeaders()});
  }

  // Lệnh tìm kiếm chỉ trả phần mô tả mẫu, không trả templateHtml nữa; muốn dựng
  // bản xem trước thì phải lấy từng mẫu bằng lệnh này.
  getTemplate(id: number): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'resume-templates/' + id, {headers: authHeaders()});
  }

  // primary = true thì chỉ lấy CV chính; để null là lấy hết. Các trường của
  // extra để trống thì compactBody bỏ đi: backend trả 400 với resumeSource ""
  // hay createdFrom "" chứ không hiểu là "không lọc".
  searchResumes(page: number, size: number, keyword: string,
                primary: boolean | null = null,
                extra: ResumeSearchExtra = {}): Observable<ResponseBackend> {
    // Không gửi templateCode: CV mỗi người có tối đa 20 cái và màn danh sách
    // lấy hết một lượt rồi tự chia thẻ, nên lọc theo mẫu ở backend không đáng.
    const filter = {
      page: page,
      size: size,
      keyword: keyword,
      primary: primary,
      resumeSource: extra.resumeSource ?? null,
      createdFrom: extra.createdFrom ?? null,
      createdTo: extra.createdTo ?? null
    };
    return this.http.post<ResponseBackend>(API_URL + 'resumes/search', compactBody(filter), {headers: authHeaders()});
  }

  deleteResume(id: number): Observable<ResponseBackend> {
    return this.http.delete<ResponseBackend>(API_URL + 'resumes/' + id, {headers: authHeaders()});
  }

  duplicateResume(id: number, title: string): Observable<ResponseBackend> {
    return this.http.post<ResponseBackend>(API_URL + 'resumes/' + id + '/duplicate', {title: title}, {headers: authHeaders()});
  }

  /** Đánh dấu CV chính. Lệnh này không có thân yêu cầu. */
  setPrimary(id: number): Observable<ResponseBackend> {
    return this.http.patch<ResponseBackend>(API_URL + 'resumes/' + id + '/primary', null, {headers: authHeaders()});
  }

  getResume(id: number): Observable<ResponseBackend> {
    return this.http.get<ResponseBackend>(API_URL + 'resumes/' + id, {headers: authHeaders()});
  }

  // Backend ghi thẳng lên nội dung hiện tại, không còn lưu theo từng bản nên
  // không có khoá chống ghi đè nào: tab nào lưu sau thì nội dung của tab đó thắng.
  updateResume(id: number, body: UpdateResumeRequest): Observable<ResponseBackend> {
    return this.http.put<ResponseBackend>(API_URL + 'resumes/' + id, body, {headers: authHeaders()});
  }

  // Tên CV không nằm trong body của PUT nên phải đổi bằng lệnh riêng.
  updateTitle(id: number, title: string): Observable<ResponseBackend> {
    return this.http.patch<ResponseBackend>(API_URL + 'resumes/' + id + '/title', {title: title}, {headers: authHeaders()});
  }
}

