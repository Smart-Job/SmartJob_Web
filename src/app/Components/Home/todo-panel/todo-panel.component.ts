// Bảng "Việc cần làm" ở đầu trang chủ, chỉ cho ứng viên đã đăng nhập.
//
// Trang chủ trả lời "có việc gì mới", còn bảng này trả lời câu người đã nộp
// hồ sơ hỏi trước tiên: "có ai đang chờ mình không". Mỗi dòng dẫn thẳng tới
// đúng màn để làm việc đó — xác nhận lịch, trả lời đề nghị, đọc đơn vừa đổi.
//
// Vì sao là thành phần riêng: bảng kiểu của trang chủ đã sát ngưỡng 10 kB.
//
// Số lệnh gọi giữ ở mức thấp nhất mà API hiện có cho phép:
// - 1 lệnh interviews/search: buổi SCHEDULED sắp tới (upcoming = true).
// - 1 lệnh applications/search lọc OFFER, rồi tối đa 5 lệnh applications/{id}
//   — vì danh sách không trả offer.expiresAt, mà không có hạn thì không nói
//   được "còn bao lâu".
// - 1 lệnh applications/search trang đầu để tìm đơn vừa đổi trạng thái.
// Ba nhóm chạy song song; nhóm nào hỏng thì chỉ nhóm đó vắng mặt.
//
// Không có việc gì thì KHÔNG dựng bảng: một tiêu đề "Việc cần làm" trên khoảng
// trống trông như trang hỏng, mà không có việc là chuyện tốt.

import {CommonModule} from '@angular/common';
import {HttpClient} from '@angular/common/http';
import {Component, OnDestroy, OnInit} from '@angular/core';
import {RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {catchError, forkJoin, map, Observable, of, Subscription, switchMap} from 'rxjs';

import {Application} from '../../../Models/application';
import {Interview} from '../../../Models/interview';
import {ResponseBackend} from '../../../Models/response';
import {ApplicationService} from '../../../Services/applicationService';
import {InterviewService} from '../../../Services/interviewService';
import {offerLeftKey} from '../../../Services/offerCountdown';
import {buildTodo, TodoItem} from '../../../Services/todoItems';
import {TokenService} from '../../../Services/tokenService';

/** Số lời đề nghị đọc chi tiết nhiều nhất: mỗi cái là một lệnh gọi riêng. */
const OFFER_LIMIT = 5;
const INTERVIEW_LIMIT = 5;
/** Trang đầu danh sách đơn đủ để bắt các đơn vừa đổi trong tuần. */
const RECENT_SIZE = 20;

@Component({
  selector: 'app-todo-panel',
  standalone: true,
  imports: [CommonModule, TranslateModule, RouterLink],
  templateUrl: './todo-panel.component.html',
  styleUrl: './todo-panel.component.scss'
})
export class TodoPanelComponent implements OnInit, OnDestroy {

  items: TodoItem[] = [];

  constructor(private http: HttpClient, private translate: TranslateService) {
  }

  tokenService: TokenService = new TokenService();
  applicationService: ApplicationService = new ApplicationService(this.http);
  interviewService: InterviewService = new InterviewService(this.http);

  private load: Subscription | null = null;

  ngOnInit(): void {
    // Khách không có đơn nào để nhắc; gọi API khi chưa đăng nhập chỉ nhận về 401.
    if (!this.tokenService.isLoggedIn()) {
      return;
    }
    this.load = forkJoin({
      interviews: this.interviews(),
      offers: this.offers(),
      recent: this.recent()
    }).subscribe(result => {
      this.items = buildTodo(result.interviews, result.offers, result.recent, Date.now());
    });
  }

  ngOnDestroy(): void {
    // Rời trang chủ trước khi sáu lệnh kịp về thì huỷ luôn, khỏi gán vào một
    // thành phần đã gỡ.
    this.load?.unsubscribe();
  }

  /** Buổi chờ ứng viên xác nhận. Backend xếp gần nhất trước khi upcoming = true. */
  private interviews(): Observable<Interview[]> {
    return this.interviewService.searchInterviews({
      page: 0,
      size: INTERVIEW_LIMIT,
      keyword: '',
      statuses: ['SCHEDULED'],
      // needsAction của backend là cờ phía nhà tuyển dụng — lệnh của ứng viên
      // bỏ qua nó — nên "chờ tôi trả lời" ở đây là SCHEDULED + sắp tới.
      needsAction: null,
      upcoming: true,
      applicationId: null
    }).pipe(
      map(response => this.pageItems<Interview>(response)),
      catchError(() => of([] as Interview[]))
    );
  }

  /** Đơn ở bước đề nghị, mỗi đơn đọc thêm bản chi tiết để lấy hạn trả lời. */
  private offers(): Observable<(Application | null)[]> {
    return this.applicationService.searchApplications({
      page: 0, size: OFFER_LIMIT, keyword: '', statuses: ['OFFER']
    }).pipe(
      map(response => this.pageItems<Application>(response).slice(0, OFFER_LIMIT)),
      switchMap(rows => rows.length
        ? forkJoin(rows.map(row => this.applicationService.getApplication(row.id).pipe(
          map(response => response.success ? response.data as Application : null),
          catchError(() => of(null))
        )))
        : of([] as (Application | null)[])),
      catchError(() => of([] as (Application | null)[]))
    );
  }

  /**
   * Trang đầu danh sách đơn. Backend xếp theo ngày NỘP chứ không theo ngày đổi
   * trạng thái, và không có tham số sắp xếp — nên đơn nộp lâu mà mới đổi có
   * thể nằm ngoài trang này. Lấy hai mươi đơn để bớt sót.
   */
  private recent(): Observable<Application[]> {
    return this.applicationService.searchApplications({
      page: 0, size: RECENT_SIZE, keyword: '', statuses: null
    }).pipe(
      map(response => this.pageItems<Application>(response)),
      catchError(() => of([] as Application[]))
    );
  }

  private pageItems<T>(response: ResponseBackend): T[] {
    return response.success && Array.isArray(response.data?.items) ? response.data.items as T[] : [];
  }

  // ---------- Đổi dữ liệu thành chữ ----------

  /** Câu việc phải làm, đứng đầu dòng. */
  actionText(item: TodoItem): string {
    if (item.kind === 'changed') {
      return this.translate.instant('home.todo.changed', {status: this.statusText(item.status)});
    }
    return this.translate.instant('home.todo.' + item.kind);
  }

  /** Dòng phụ: hạn trả lời, giờ phỏng vấn, hoặc lúc đơn đổi. */
  whenText(item: TodoItem): string {
    if (item.kind === 'offer') {
      if (!item.left) {
        return '';
      }
      const text = offerLeftKey(item.left);
      return this.translate.instant(text.key, text.params);
    }
    const at = new Date(item.at ?? '');
    if (Number.isNaN(at.getTime())) {
      return '';
    }
    return at.toLocaleString(this.locale(), {
      weekday: item.kind === 'interview' ? 'short' : undefined,
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
    });
  }

  /** Hạn trả lời còn dưới một ngày hoặc đã hết: giọng gấp. */
  isUrgent(item: TodoItem): boolean {
    return item.kind === 'offer' && !!item.left?.urgent;
  }

  statusText(status: string | null | undefined): string {
    if (!status) {
      return '';
    }
    const key = 'apps.status.' + status;
    const text = this.translate.instant(key);
    return text === key ? status : text;
  }

  trackItem(_: number, item: TodoItem): string {
    return item.kind + '-' + item.id;
  }

  private locale(): string {
    return (this.translate.currentLang ?? '').startsWith('en') ? 'en-GB' : 'vi-VN';
  }
}
