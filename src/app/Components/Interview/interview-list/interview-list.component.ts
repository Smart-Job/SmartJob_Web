// Lịch phỏng vấn: một màn danh sách, một màn chi tiết.
//
// Hai đường dẫn, hai mặt của cùng một thành phần. /interviews là danh sách,
// /interviews/12 là một buổi chiếm cả trang. Không chia đôi màn nữa: khung chi
// tiết ở đây dài — khối giờ, dải trả lời, ba khung hỏi lại, địa chỉ, nhận xét,
// lịch sử xin đổi giờ — nhét nó vào nửa màn là bắt người ta cuộn trong một ô
// hẹp để đọc thứ quan trọng nhất của buổi phỏng vấn.
//
// Bộ lọc của danh sách nằm trong chính đường dẫn, nên bấm quay lại trình duyệt
// hay bấm đường về trên màn chi tiết đều trả đúng danh sách người ta rời đi.
//
// Câu hỏi của màn này khác màn hồ sơ đã nộp. Đơn ứng tuyển
// hỏi "tôi đang ở đâu", nên thứ lớn nhất là vạch tiến trình. Buổi phỏng vấn hỏi
// "khi nào, ở đâu, tôi phải trả lời gì" — nó là một điểm trên trục thời gian có
// hạn chót đi kèm. Nên thứ lớn nhất ở đây là khối giờ, và dải hành động nằm
// ngay dưới nó chứ không nằm cuối trang như nút rút đơn.
//
// Mọi so sánh thời gian đều quy về serverTime chứ không theo đồng hồ máy: cửa
// vào phòng chỉ mở trong một khoảng hẹp, máy lệch mười phút là lỡ buổi.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Params, Router, RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  INTERVIEW_STATES,
  Interview,
  InterviewFilter,
  InterviewStatus,
  JoinRoom,
  RescheduleRequest
} from '../../../Models/interview';
import {ResponseBackend} from '../../../Models/response';
import {buildIcs, downloadIcs} from '../../../Services/calendarIcs';
import {InterviewService} from '../../../Services/interviewService';
import {TokenService} from '../../../Services/tokenService';
import {ToastService} from '../../../Services/toastService';
import {dayEndIso, dayStartIso} from '../../../Services/searchBody';
import {roomUrl} from '../../../Services/videoRoom';
import {MenuComponent} from '../../Share/menu/menu.component';
import {DatePickerComponent} from '../../Share/date-picker/date-picker.component';
import {formatDate, formatDateTime, formatTime, toDateTimeKey, weekdayName} from '../../../Services/dateFormat';

const PAGE_SIZE = 20;
/** Số khung giờ nhiều nhất được chào trong một lần xin đổi giờ. */
const MAX_TIMES = 3;
/** Giờ sớm nhất chào được, tính từ bây giờ: không ai xếp lại lịch trong 30 phút. */
const LEAD_MS = 60 * 60 * 1000;
/** Đồng hồ chỉ chạy khi buổi phỏng vấn còn trong tầm một ngày. */
const TICK_WINDOW_MS = 24 * 60 * 60 * 1000;
/** Nhớ bộ lọc của danh sách, để đường về từ màn chi tiết trả đúng chỗ đã rời. */
const LIST_QUERY_KEY = 'iv.filters';

type Panel = '' | 'decline' | 'time' | 'pull';

@Component({
  selector: 'app-interview-list',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, RouterLink, MenuComponent, DatePickerComponent],
  templateUrl: './interview-list.component.html',
  styleUrl: './interview-list.component.scss'
})
export class InterviewListComponent implements OnInit, OnDestroy {

  items: Interview[] = [];
  selectedId: number = 0;
  detail: Interview | null = null;

  loading: boolean = true;
  failed: boolean = false;

  keyword: string = '';
  /** Từ khoá của lần tìm gần nhất, không phải chữ đang gõ trong ô. */
  searched: string = '';
  picked: InterviewStatus[] = [];
  onlyAction: boolean = false;
  onlyUpcoming: boolean = false;
  /** Chỉ xem các vòng của một đơn, khi mở sang từ màn hồ sơ đã nộp. */
  ofApplication: number = 0;
  /**
   * Khoảng ngày hẹn, dạng YYYY-MM-DD của ô chọn ngày; đổi sang Instant lúc gửi.
   * Không thêm lọc theo tin (postId): ứng viên lọc theo đơn đã đủ, mà mỗi đơn
   * gắn đúng một tin.
   */
  dateFrom: string = '';
  dateTo: string = '';

  page: number = 0;
  totalPages: number = 0;
  totalItems: number = 0;

  /** Đánh số lần tải để kết quả của lần trước không rơi vào danh sách mới. */
  private loadToken: number = 0;

  /** Đường dẫn có mã buổi thì đây là màn chi tiết, không thì là màn danh sách. */
  isDetail: boolean = false;
  /** Bộ lọc của danh sách vừa rời, gắn vào đường về trên màn chi tiết. */
  backQuery: Params = {};

  // ---------- Thời gian ----------

  /**
   * Chênh lệch giữa đồng hồ máy chủ và đồng hồ máy này, đo lại sau mỗi lần
   * backend trả lời. Mọi câu hỏi "đã tới giờ chưa" đều cộng số này vào.
   */
  private skew: number = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  // ---------- Khung trả lời ----------

  panel: Panel = '';
  declineReason: string = '';
  /** Các khung giờ chào ra, ở dạng chuỗi của ô datetime-local. */
  times: string[] = [''];
  timeReason: string = '';
  /**
   * Lần gửi trước bị backend chặn. Hiện thêm nút gửi đè, vì lý do hay gặp nhất
   * là giờ chào ra đụng một buổi khác và backend chờ người dùng khẳng định lại.
   */
  blocked: boolean = false;

  busy: boolean = false;
  joining: boolean = false;

  tokenService: TokenService = new TokenService();

  readonly tabs: InterviewStatus[] = INTERVIEW_STATES;
  readonly maxTimes: number = MAX_TIMES;

  // Khung trả lời mở ra là đưa con trỏ vào nó, không thì người dùng bàn phím
  // không biết vừa có ai hỏi gì.
  @ViewChild('panelBox') set panelBox(box: ElementRef<HTMLElement> | undefined) {
    box?.nativeElement.focus();
  }

  constructor(private http: HttpClient,
              private route: ActivatedRoute,
              private router: Router,
              private toast: ToastService,
              private translate: TranslateService) {
  }

  interviewService: InterviewService = new InterviewService(this.http);

  ngOnInit() {
    if (this.isGuest) {
      this.loading = false;
      return;
    }

    // /interviews và /interviews/:id là hai route khác nhau nên Angular dựng lại
    // thành phần mỗi lần qua lại giữa chúng; ảnh chụp đủ để biết đang ở màn nào.
    const id = Number(this.route.snapshot.paramMap.get('id') ?? 0);
    if (id) {
      this.isDetail = true;
      this.backQuery = this.recallFilters();

      // NHƯNG /interviews/1 sang /interviews/2 là CÙNG một route: Angular dùng lại
      // đúng thành phần này và ngOnInit không chạy lần nữa. Đọc ảnh chụp một
      // lần thì cái thứ hai trở đi đổi đường dẫn mà màn hình đứng yên — bảng
      // thông báo bày nhiều mục cùng loại nên bấm liên tiếp là chuyện thường.
      // Dòng này phát ngay giá trị hiện tại nên kiêm luôn lần nạp đầu.
      this.route.paramMap.subscribe(params => {
        const next = Number(params.get('id') ?? 0);
        if (!next || next === this.selectedId) {
          return;
        }
        const first = this.selectedId === 0;
        this.pick(next);
        if (!first) {
          window.scrollTo({top: 0, behavior: 'smooth'});
        }
      });
      return;
    }

    this.readFilters();
    this.search();
  }

  /** Bộ lọc nằm trong đường dẫn: chia được cho người khác, quay lại được. */
  private readFilters(): void {
    const query = this.route.snapshot.queryParamMap;
    this.keyword = query.get('q') ?? '';
    this.picked = (query.get('s') ?? '').split(',')
      .filter(value => INTERVIEW_STATES.includes(value as InterviewStatus)) as InterviewStatus[];
    this.onlyAction = query.get('action') === '1';
    this.onlyUpcoming = query.get('upcoming') === '1';
    this.ofApplication = Number(query.get('application') ?? 0);
    // Ngày hỏng trong đường dẫn thì bỏ, đừng gửi lên cho backend trả 400.
    this.dateFrom = dayStartIso(query.get('from') ?? '') ? query.get('from')! : '';
    this.dateTo = dayEndIso(query.get('to') ?? '') ? query.get('to')! : '';
    this.page = Math.max(0, Number(query.get('page') ?? 1) - 1);
  }

  /** Chỉ ghi thứ khác mặc định, để đường dẫn sạch khi không lọc gì. */
  private writeFilters(): void {
    const params: Params = {};
    if (this.searched) {
      params['q'] = this.searched;
    }
    if (this.picked.length) {
      params['s'] = this.picked.join(',');
    }
    if (this.onlyAction) {
      params['action'] = 1;
    }
    if (this.onlyUpcoming) {
      params['upcoming'] = 1;
    }
    if (this.ofApplication) {
      params['application'] = this.ofApplication;
    }
    if (this.dateFrom) {
      params['from'] = this.dateFrom;
    }
    if (this.dateTo) {
      params['to'] = this.dateTo;
    }
    if (this.page) {
      params['page'] = this.page + 1;
    }
    this.backQuery = params;
    try {
      sessionStorage.setItem(LIST_QUERY_KEY, JSON.stringify(params));
    } catch {
      // Trình duyệt chặn lưu trữ thì đường về mất bộ lọc, không hỏng gì thêm.
    }
    this.router.navigate([], {relativeTo: this.route, queryParams: params, replaceUrl: true});
  }

  private recallFilters(): Params {
    try {
      return JSON.parse(sessionStorage.getItem(LIST_QUERY_KEY) ?? '{}') as Params;
    } catch {
      return {};
    }
  }

  ngOnDestroy(): void {
    this.stopTick();
  }

  // Esc đóng khung trả lời. Không chạm tới gì đang gửi đi.
  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.busy) {
      this.closePanel();
    }
  }

  get isGuest(): boolean {
    return !this.tokenService.isLoggedIn();
  }

  goLogin(): void {
    this.router.navigate(['/login']);
  }

  // ---------- Danh sách ----------

  search(): void {
    const token = ++this.loadToken;
    this.loading = true;
    this.failed = false;
    this.searched = this.keyword.trim();
    this.writeFilters();

    const filter: InterviewFilter = {
      page: this.page,
      size: PAGE_SIZE,
      keyword: this.searched,
      // Mảng rỗng và null khác nhau với backend, nên không lọc thì gửi null.
      statuses: this.picked.length ? this.picked : null,
      // Gửi false nghĩa là "chỉ những buổi không cần trả lời", không phải "bỏ lọc".
      needsAction: this.onlyAction ? true : null,
      upcoming: this.onlyUpcoming ? true : null,
      applicationId: this.ofApplication || null,
      from: dayStartIso(this.dateFrom),
      to: dayEndIso(this.dateTo)
    };

    this.interviewService.searchInterviews(filter).subscribe({
      next: (response: ResponseBackend) => {
        if (token !== this.loadToken) {
          return;
        }
        this.loading = false;
        if (!response.success) {
          this.fail(response.message);
          return;
        }
        const page = response.data ?? {};
        this.items = page.items ?? [];
        this.totalPages = page.totalPages ?? 0;
        this.totalItems = page.totalItems ?? 0;
        if (this.items.length) {
          this.readClock(this.items[0]);
        }
      },
      error: (error: HttpErrorResponse) => {
        if (token !== this.loadToken) {
          return;
        }
        this.loading = false;
        this.fail(error.error?.message ?? this.translate.instant('common.systemError'));
      }
    });
  }

  private fail(message: string): void {
    this.failed = true;
    this.items = [];
    this.detail = null;
    this.selectedId = 0;
    this.stopTick();
    this.toast.error(message);
  }

  /**
   * Giữ buổi đang đọc nếu nó còn trong kết quả, không thì mở buổi đầu tiên —
   * khung bên phải không để trống trong khi bên trái đang có buổi.
   */
  onSearch(): void {
    this.page = 0;
    this.search();
  }

  toggleStatus(status: InterviewStatus): void {
    const at = this.picked.indexOf(status);
    if (at >= 0) {
      this.picked.splice(at, 1);
    } else {
      this.picked.push(status);
    }
    this.page = 0;
    this.search();
  }

  isPicked(status: InterviewStatus): boolean {
    return this.picked.includes(status);
  }

  toggleAction(): void {
    this.onlyAction = !this.onlyAction;
    this.page = 0;
    this.search();
  }

  toggleUpcoming(): void {
    this.onlyUpcoming = !this.onlyUpcoming;
    this.page = 0;
    this.search();
  }

  get hasFilter(): boolean {
    return !!this.searched || !!this.picked.length || this.onlyAction
      || this.onlyUpcoming || !!this.ofApplication || !!this.dateFrom || !!this.dateTo;
  }

  /**
   * Đổi một đầu của khoảng ngày. Chọn ngược thì đổi chỗ hai đầu thay vì gửi
   * một khoảng rỗng mà backend chỉ trả về danh sách trống.
   */
  onDates(): void {
    if (this.dateFrom && this.dateTo && this.dateFrom > this.dateTo) {
      [this.dateFrom, this.dateTo] = [this.dateTo, this.dateFrom];
    }
    this.onSearch();
  }

  clearFilters(): void {
    this.keyword = '';
    this.picked = [];
    this.dateFrom = '';
    this.dateTo = '';
    this.onlyAction = false;
    this.onlyUpcoming = false;
    this.ofApplication = 0;
    this.page = 0;
    this.search();
  }

  goPage(page: number): void {
    if (page < 0 || page >= this.totalPages || page === this.page) {
      return;
    }
    this.page = page;
    this.search();
  }

  /** Lấy bản đầy đủ của một buổi: có thêm lịch sử xin đổi giờ và nhận xét. */
  private pick(id: number): void {
    this.selectedId = id;
    this.detail = null;
    this.loading = true;
    this.failed = false;
    this.closePanel();

    this.interviewService.getInterview(id).subscribe({
      next: (response: ResponseBackend) => {
        if (id !== this.selectedId) {
          return;
        }
        this.loading = false;
        if (!response.success || !response.data) {
          this.failed = true;
          this.toast.error(response.message);
          return;
        }
        this.apply(response.data as Interview);
      },
      error: (error: HttpErrorResponse) => {
        if (id !== this.selectedId) {
          return;
        }
        this.loading = false;
        this.failed = true;
        this.toast.error(error.error?.message ?? this.translate.instant('common.systemError'));
      }
    });
  }

  /** Tải hỏng thì thử lại đúng thứ đang xem, chứ không quay về danh sách. */
  reload(): void {
    if (this.isDetail) {
      this.pick(this.selectedId);
    } else {
      this.search();
    }
  }

  /**
   * Nhận một bản mới của buổi đang mở. Sáu trong bảy lệnh trả về nguyên buổi
   * sau khi đổi, nên làm xong là vá thẳng vào đây — kể cả dòng bên trái — thay
   * vì tải lại cả danh sách. Tải lại thì buổi vừa trả lời xong có thể rơi khỏi
   * bộ lọc đang đặt và biến mất ngay trước mắt người vừa bấm.
   */
  private apply(row: Interview): void {
    this.detail = row;
    this.readClock(row);
    const at = this.items.findIndex(item => item.id === row.id);
    if (at >= 0) {
      this.items[at] = row;
    }
    this.startTick(row);
  }

  // ---------- Đồng hồ ----------

  private readClock(row: Interview): void {
    const server = Date.parse(row.serverTime ?? '');
    if (!Number.isNaN(server)) {
      this.skew = server - Date.now();
    }
  }

  /** Giờ hiện tại theo đồng hồ máy chủ. */
  private now(): number {
    return Date.now() + this.skew;
  }

  /**
   * Nhịp một giây cho đồng hồ đếm ngược. Chỉ chạy khi buổi đang mở còn trong
   * tầm một ngày: không để một màn hình bỏ quên chạy nhịp suốt buổi chiều.
   */
  private startTick(row: Interview): void {
    this.stopTick();
    const at = Date.parse(row.scheduledAt ?? '');
    const near = !Number.isNaN(at) && at - this.now() < TICK_WINDOW_MS;
    const live = row.status === 'SCHEDULED' || row.status === 'CONFIRMED'
      || row.status === 'RESCHEDULE_REQUESTED';
    if (!near || !live) {
      return;
    }
    // Chỉ cần nhịp đập: Angular tự chạy lại template sau mỗi lần hẹn giờ nổ,
    // nên đồng hồ trong khung tự lùi một giây mà không phải gán gì.
    this.timer = setInterval(() => {
    }, 1000);
  }

  private stopTick(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  // ---------- Việc ứng viên làm được ----------

  // Backend không trả cờ canConfirm / canDecline như bên đơn ứng tuyển, nên
  // mấy điều kiện dưới đây là suy ra. Suy sai thì lệnh ghi hỏng, mà lệnh ghi
  // hỏng là đọc lại buổi ngay — nút sai sẽ tự biến mất sau một lần bấm.

  canConfirm(row: Interview): boolean {
    return row.status === 'SCHEDULED' && !this.pendingTime(row);
  }

  canDecline(row: Interview): boolean {
    return row.status === 'SCHEDULED' || row.status === 'CONFIRMED'
      || row.status === 'RESCHEDULE_REQUESTED';
  }

  canAskTime(row: Interview): boolean {
    return (row.status === 'SCHEDULED' || row.status === 'CONFIRMED')
      && !this.pendingTime(row) && this.timesLeft(row) > 0;
  }

  timesLeft(row: Interview): number {
    return row.rescheduleRequestsLeft ?? 0;
  }

  /** Lời xin đổi giờ đang chờ trả lời, nếu có. */
  pendingTime(row: Interview): RescheduleRequest | null {
    const ask = row.pendingRescheduleRequest;
    return ask && ask.status === 'PENDING' ? ask : null;
  }

  /** Buổi đã khép lại, không còn gì để trả lời. */
  isOver(row: Interview | null): boolean {
    return !!row && (row.status === 'DECLINED' || row.status === 'CANCELLED'
      || row.status === 'COMPLETED' || row.status === 'NO_SHOW');
  }

  // ---------- Thêm vào lịch ----------

  /** Chỉ buổi còn mở và chưa kết thúc mới đáng thêm vào lịch. */
  canAddToCalendar(row: Interview): boolean {
    const end = this.endTime(row);
    return !this.isOver(row) && !!end && end.getTime() > this.now();
  }

  /** Giờ kết thúc: endsAt nếu backend có, không thì cộng thời lượng vào giờ hẹn. */
  private endTime(row: Interview): Date | null {
    const ends = this.parse(row.endsAt);
    if (ends) {
      return ends;
    }
    const at = this.parse(row.scheduledAt);
    // Thiếu thời lượng thì giữ chỗ một giờ: một sự kiện dài 0 phút thì lịch
    // của điện thoại vẽ thành một vạch mảnh, không ai nhìn thấy.
    return at ? new Date(at.getTime() + (row.durationMinutes || 60) * 60000) : null;
  }

  /**
   * Tải tệp .ics của buổi phỏng vấn. Dựng hết ở đây, không gọi API.
   *
   * Buổi trực tuyến không có đường dẫn họp riêng — phòng họp mở từ chính trang
   * buổi phỏng vấn — nên nơi gặp ghi "trực tuyến" và đường dẫn trỏ về trang
   * này, nơi có nút vào phòng.
   */
  addToCalendar(row: Interview): void {
    const start = this.parse(row.scheduledAt);
    const end = this.endTime(row);
    if (!start || !end) {
      return;
    }
    const page = window.location.origin + '/interviews/' + row.id;
    const post = row.post?.title ?? '';
    const company = this.companyName(row);
    // Tên sự kiện nói phỏng vấn cho việc gì, ở đâu: trong lịch nó nằm giữa
    // mọi việc khác của người ta, "Vòng 1" một mình thì không ai hiểu.
    const title = this.translate.instant(company ? 'iv.icsTitle' : 'iv.icsTitleShort', {
      post: post || this.roundName(row),
      company: company
    });
    const notes = [
      this.roundName(row) + ' · ' + this.typeText(row),
      row.contactInfo ? this.translate.instant('iv.icsContact', {info: row.contactInfo}) : '',
      row.noteForCandidate ?? '',
      page
    ].filter(Boolean).join('\n\n');

    const content = buildIcs({
      uid: 'interview-' + row.id + '@smartjob',
      start: start,
      end: end,
      title: title,
      location: row.type === 'ONLINE' ? this.translate.instant('iv.icsOnline') : this.addressText(row),
      description: notes,
      url: page
    });
    downloadIcs('phong-van-' + row.id + '.ics', content);
  }

  /** Một dòng nói vì sao không còn trả lời được nữa. */
  get overWhy(): string {
    const row = this.detail;
    if (!row || !this.isOver(row)) {
      return '';
    }
    return this.text('iv.over.' + row.status);
  }

  openDecline(): void {
    this.panel = 'decline';
    this.declineReason = '';
  }

  openTime(): void {
    this.panel = 'time';
    this.times = [''];
    this.timeReason = '';
    this.blocked = false;
  }

  openPull(): void {
    this.panel = 'pull';
  }

  closePanel(): void {
    this.panel = '';
  }

  // ---------- Nhận lời ----------

  confirm(): void {
    const row = this.detail;
    if (!row || this.busy) {
      return;
    }
    this.busy = true;
    this.interviewService.confirm(row.id).subscribe({
      next: (response: ResponseBackend) => this.done(response, row.id),
      error: (error: HttpErrorResponse) => this.writeFailed(error, row.id)
    });
  }

  // ---------- Từ chối ----------

  submitDecline(): void {
    const row = this.detail;
    if (!row || this.busy) {
      return;
    }
    const reason = this.declineReason.trim();
    // Khác rút đơn ứng tuyển: ở đây backend bắt buộc có lý do, nên chặn trước
    // thay vì để người dùng nhận một câu từ chối cộc lốc.
    if (!reason) {
      this.toast.error(this.translate.instant('iv.needReason'));
      return;
    }
    this.busy = true;
    this.interviewService.decline(row.id, reason).subscribe({
      next: (response: ResponseBackend) => this.done(response, row.id),
      error: (error: HttpErrorResponse) => this.writeFailed(error, row.id)
    });
  }

  // ---------- Xin đổi giờ ----------

  addTime(): void {
    if (this.times.length < MAX_TIMES) {
      this.times.push('');
    }
  }

  dropTime(index: number): void {
    this.times.splice(index, 1);
    if (!this.times.length) {
      this.times.push('');
    }
  }

  trackByIndex(index: number): number {
    return index;
  }

  /** Giờ sớm nhất chọn được cho một khung, dạng 'yyyy-MM-ddTHH:mm' theo giờ máy. */
  get minTime(): string {
    return toDateTimeKey(new Date(this.now() + LEAD_MS));
  }

  /**
   * Gửi lời xin đổi giờ. force là lần gửi lại sau khi backend chặn: nó mang
   * theo confirmConflict để nói "tôi biết giờ này trùng, cứ gửi".
   */
  submitTime(force: boolean): void {
    const row = this.detail;
    if (!row || this.busy) {
      return;
    }

    const reason = this.timeReason.trim();
    if (!reason) {
      this.toast.error(this.translate.instant('iv.needReason'));
      return;
    }

    const filled = this.times.map(value => value.trim()).filter(Boolean);
    if (!filled.length) {
      this.toast.error(this.translate.instant('iv.needTime'));
      return;
    }

    const iso: string[] = [];
    for (const value of filled) {
      const at = new Date(value);
      if (Number.isNaN(at.getTime())) {
        this.toast.error(this.translate.instant('iv.badTime'));
        return;
      }
      // Giờ đã trôi qua thì backend từ chối cả lô; chặn ở đây để người dùng
      // biết đúng ô nào sai thay vì nhận một câu chung.
      if (at.getTime() <= this.now()) {
        this.toast.error(this.translate.instant('iv.pastTime'));
        return;
      }
      iso.push(at.toISOString());
    }
    if (new Set(iso).size !== iso.length) {
      this.toast.error(this.translate.instant('iv.dupTime'));
      return;
    }

    this.busy = true;
    this.interviewService.askReschedule(row.id, iso, reason, force).subscribe({
      next: (response: ResponseBackend) => {
        if (!response.success) {
          // Giữ khung mở và mở lối gửi đè: giờ vừa gõ không mất. Vẫn đọc lại
          // buổi vì lý do bị chặn có thể là nó đã đổi ở nơi khác.
          this.busy = false;
          this.blocked = true;
          this.toast.error(response.message);
          this.reread(row.id, true);
          return;
        }
        this.done(response, row.id);
      },
      error: (error: HttpErrorResponse) => {
        this.blocked = true;
        this.writeFailed(error, row.id, true);
      }
    });
  }

  // ---------- Rút lời xin đổi giờ ----------

  submitPull(): void {
    const row = this.detail;
    if (!row || this.busy) {
      return;
    }
    this.busy = true;
    this.interviewService.pullReschedule(row.id).subscribe({
      next: (response: ResponseBackend) => this.done(response, row.id),
      error: (error: HttpErrorResponse) => this.writeFailed(error, row.id)
    });
  }

  // ---------- Vào phòng ----------

  /** open: vào được ngay. soon: chưa tới giờ mở. shut: đã quá giờ. none: không có cửa. */
  joinState(row: Interview): string {
    if (row.type !== 'ONLINE' || this.isOver(row)) {
      return 'none';
    }
    if (row.canJoin) {
      return 'open';
    }
    const opens = Date.parse(row.joinOpensAt ?? '');
    if (!Number.isNaN(opens) && opens > this.now()) {
      return 'soon';
    }
    const shuts = Date.parse(row.joinClosesAt ?? '');
    if (!Number.isNaN(shuts) && shuts <= this.now()) {
      return 'shut';
    }
    return 'none';
  }

  /**
   * Xin giấy vào phòng rồi mở phòng họp của VideoSDK ở thẻ mới.
   *
   * Thẻ mới phải mở ngay trong cú bấm, trước khi gọi mạng: mở sau khi có trả
   * lời thì trình duyệt coi là cửa sổ tự bật và chặn mất. Nên mở trước một thẻ
   * trống, xin được giấy rồi mới đẩy địa chỉ phòng vào đó. Thẻ nào vẫn bị chặn
   * thì đi thẳng ở thẻ này, còn hơn là không vào được phòng.
   */
  join(): void {
    const row = this.detail;
    if (!row || this.joining) {
      return;
    }
    this.joining = true;
    const tab = this.openWaitingTab();
    this.interviewService.join(row.id).subscribe({
      next: (response: ResponseBackend) => {
        this.joining = false;
        if (!response.success || !response.data) {
          tab?.close();
          this.toast.error(response.message);
          this.reread(row.id);
          return;
        }
        const back = window.location.origin + '/interviews/' + row.id;
        // response.data đã là ruột của bao thư rồi: HttpClient trả về thân
        // phản hồi, không bọc thêm tầng nào nữa. Đào xuống response.data.data
        // là chạm đáy và tên hoá ra rỗng.
        const url = roomUrl(response.data as JoinRoom, back, this.lang(), this.myName());
        if (tab) {
          // replace: thẻ trống không nằm lại trong lịch sử của thẻ mới, nên
          // rời phòng rồi bấm quay lại không rơi vào một trang trắng.
          tab.location.replace(url);
          tab.focus();
        } else {
          window.location.href = url;
        }
      },
      error: (error: HttpErrorResponse) => {
        this.joining = false;
        tab?.close();
        this.writeFailed(error, row.id);
      }
    });
  }

  /** Tên để hiện trong phòng khi giấy vào phòng không kèm tên. */
  private myName(): string {
    const stored = (this.tokenService.getUser()?.fullName ?? '').trim();
    return stored || this.text('iv.inRoom', 'Ứng viên');
  }

  /**
   * Mở sẵn thẻ mới và viết vào đó một dòng chờ — một thẻ trắng trơn đứng im
   * trong lúc gọi mạng trông như hỏng. Trả về null nếu trình duyệt chặn.
   */
  private openWaitingTab(): Window | null {
    const tab = window.open('', '_blank');
    if (!tab) {
      return null;
    }
    // Cắt đường trang phòng họp lần ngược về thẻ này.
    tab.opener = null;
    const waiting = this.text('iv.opening', 'Đang mở phòng...');
    tab.document.title = waiting;
    const body = tab.document.body;
    if (body) {
      body.textContent = waiting;
      body.setAttribute('style', 'margin:0;height:100vh;display:grid;place-items:center;'
        + 'font:15px/1.5 system-ui,sans-serif;color:#4A5A3C;background:#F6F9F1');
    }
    return tab;
  }

  // ---------- Kết thúc một lệnh ghi ----------

  /** Lệnh ghi xong. Backend trả luôn bản mới của buổi nên không phải đọc lại. */
  private done(response: ResponseBackend, id: number): void {
    this.busy = false;
    if (!response.success) {
      this.toast.error(response.message);
      this.reread(id);
      return;
    }
    this.closePanel();
    this.toast.success(response.message);
    if (response.data) {
      this.apply(response.data as Interview);
    } else {
      this.reread(id);
    }
  }

  /**
   * Lệnh ghi hỏng. Gần như lần nào cũng vì buổi đã đổi ở nơi khác kể từ lần
   * đọc này — nhà tuyển dụng dời giờ hoặc huỷ, hoặc chính người dùng mở hai
   * tab. Buổi phỏng vấn không có version để backend chặn giúp, nên đọc lại
   * ngay là cách duy nhất biết mình đang nhìn cái gì.
   *
   * keepOpen dành cho lúc xin đổi giờ: giữ khung mở để mấy khung giờ vừa gõ
   * không mất, vì người dùng sắp gửi lại chính chúng.
   */
  private writeFailed(error: HttpErrorResponse, id: number, keepOpen: boolean = false): void {
    this.busy = false;
    this.toast.error(error.error?.message ?? this.translate.instant('common.systemError'));
    this.reread(id, keepOpen);
  }

  private reread(id: number, keepOpen: boolean = false): void {
    this.interviewService.getInterview(id).subscribe({
      next: (response: ResponseBackend) => {
        if (id !== this.selectedId || !response.success || !response.data) {
          return;
        }
        const row = response.data as Interview;
        this.apply(row);
        // Việc vừa định làm nay không làm được nữa thì khung cũng không còn
        // nghĩa gì: đóng nó thay vì để người dùng bấm lần nữa cho hỏng tiếp.
        if (keepOpen) {
          return;
        }
        const still = (this.panel === 'decline' && this.canDecline(row))
          || (this.panel === 'time' && this.canAskTime(row))
          || (this.panel === 'pull' && !!this.pendingTime(row));
        if (!still) {
          this.closePanel();
        }
      },
      error: () => {
      }
    });
  }

  // ---------- Đổi dữ liệu thành chữ đọc được ----------

  /** URL logo đã tải hỏng. Chỉ sống trong một màn, đúng tầm nó cần. */
  private brokenLogos: Set<string> = new Set<string>();

  /**
   * Địa chỉ logo công ty, hoặc rỗng nếu không có gì để hiện.
   *
   * Backend trả địa chỉ tuyệt đối trỏ vào /files/{id}/download, và lệnh đó
   * CÔNG KHAI — không cần token, nên thẻ <img> dùng thẳng được. Nhưng có mã
   * tệp đã chết (/files/9/download trả 404), nên URL nào tải hỏng thì nhớ lại
   * và thôi trả về: ô ảnh vỡ của trình duyệt trông như lỗi ứng dụng.
   */
  logoUrl(row: Interview): string {
    const url = row.company?.logoUrl ?? '';
    return url && !this.brokenLogos.has(url) ? url : '';
  }

  /** Gọi từ (error) của thẻ <img>. Nhớ một lần, không thử lại. */
  logoFailed(url: string | null | undefined): void {
    if (url) {
      this.brokenLogos.add(url);
    }
  }

  /** Hai chữ cái đầu của tên công ty, dùng khi không có logo. */
  initials(row: Interview): string {
    const parts = this.companyName(row).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) {
      return '?';
    }
    const first = parts[0].charAt(0);
    const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
    return (first + last).toUpperCase();
  }

  companyName(row: Interview): string {
    return row.company?.tradeName || row.company?.name || '';
  }

  /** Tên vòng do nhà tuyển dụng đặt; không đặt thì gọi theo số vòng. */
  roundName(row: Interview): string {
    return row.roundTitle || this.translate.instant('iv.round', {round: row.roundNo || 1});
  }

  /**
   * Nhãn đợt tuyển ("Đợt 2") lấy thẳng từ recruitmentRound của buổi, rỗng khi
   * backend không trả. KHÁC roundNo (vòng phỏng vấn của hồ sơ), và không bao
   * giờ suy ra từ ngày phỏng vấn. Ứng viên không có API liệt kê đợt của một
   * tin, nên ở đây chỉ có nhãn, không có ô lọc theo đợt.
   */
  recruitRoundText(row: Interview): string {
    const round = row.recruitmentRound;
    return typeof round === 'number' && Number.isInteger(round) && round > 0
      ? this.translate.instant('iv.recruitRound', {no: round})
      : '';
  }

  statusText(status: string | null): string {
    return status ? this.text('iv.status.' + status, status) : '';
  }

  typeText(row: Interview): string {
    return this.text('iv.type.' + row.type, row.type);
  }

  /** Ngày trong ô lịch của danh sách: chỉ số ngày. */
  dayNumber(value: string): string {
    const at = new Date(value);
    return Number.isNaN(at.getTime()) ? '' : String(at.getDate());
  }

  /** Tháng trong ô lịch, viết tắt theo ngôn ngữ đang dùng. */
  monthName(value: string): string {
    const at = new Date(value);
    return Number.isNaN(at.getTime()) ? '' : at.toLocaleDateString(this.locale(), {month: 'short'});
  }

  /** Ngày đầy đủ, có thứ: "Thứ Ba, 21/10/2026". Phần ngày luôn dd/MM/yyyy. */
  fullDate(value: string | null): string {
    const at = this.parse(value);
    return at ? weekdayName(at, this.translate.currentLang) + ', ' + formatDate(at) : '';
  }

  /** HH:mm. */
  clock(value: string | null): string {
    return formatTime(this.parse(value));
  }

  /** dd/MM/yyyy HH:mm. */
  dateTime(value: string | null): string {
    return formatDateTime(this.parse(value));
  }

  /** Giờ kết thúc: lấy endsAt nếu có, không thì cộng thời lượng vào giờ hẹn. */
  endClock(row: Interview): string {
    if (row.endsAt) {
      return this.clock(row.endsAt);
    }
    const at = this.parse(row.scheduledAt);
    if (!at || !row.durationMinutes) {
      return '';
    }
    return this.clock(new Date(at.getTime() + row.durationMinutes * 60000).toISOString());
  }

  /** Buổi đã trôi qua giờ hẹn. */
  isPast(row: Interview): boolean {
    const at = this.parse(row.scheduledAt);
    return !!at && at.getTime() < this.now();
  }

  /**
   * Còn bao lâu nữa tới mốc này. Trả chuỗi rỗng khi mốc đã qua, để template
   * khỏi phải hỏi hai lần.
   */
  countdown(value: string | null): string {
    const at = this.parse(value);
    if (!at) {
      return '';
    }
    const left = Math.floor((at.getTime() - this.now()) / 1000);
    if (left <= 0) {
      return '';
    }
    const days = Math.floor(left / 86400);
    const hours = Math.floor(left % 86400 / 3600);
    const mins = Math.floor(left % 3600 / 60);
    const secs = left % 60;
    if (days) {
      return this.translate.instant('iv.inDays', {d: days, h: hours});
    }
    if (hours) {
      return this.translate.instant('iv.inHours', {h: hours, m: mins});
    }
    if (mins) {
      return this.translate.instant('iv.inMins', {m: mins, s: secs});
    }
    return this.translate.instant('iv.inSecs', {s: secs});
  }

  /** Số giây có mặt, đọc thành "42 phút". */
  minutesText(seconds: number | null): string {
    if (!seconds) {
      return '';
    }
    return this.translate.instant('iv.minutes', {m: Math.max(1, Math.round(seconds / 60))});
  }

  /** Địa chỉ gộp một dòng: số nhà, phường, tỉnh. */
  addressText(row: Interview): string {
    const place = row.address;
    if (!place) {
      return '';
    }
    const english = this.locale().startsWith('en');
    const parts = [
      place.detailAddress,
      english ? (place.ward?.nameEn || place.ward?.name) : place.ward?.name,
      english ? (place.province?.nameEn || place.province?.name) : place.province?.name
    ];
    return parts.filter(Boolean).join(', ');
  }

  /** Đường dẫn chỉ đường. Có toạ độ thì dùng toạ độ, không thì dùng địa chỉ chữ. */
  mapUrl(row: Interview): string {
    const place = row.address;
    if (!place) {
      return '';
    }
    const query = place.latitude != null && place.longitude != null
      ? place.latitude + ',' + place.longitude
      : this.addressText(row);
    return query ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query) : '';
  }

  /** Nhà tuyển dụng có đồng ý cho ứng viên xem kết quả không. */
  sharedFeedback(row: Interview): boolean {
    return !!row.feedback && row.feedback.shareResultWithCandidate;
  }

  askStatusText(ask: RescheduleRequest): string {
    return this.text('iv.ask.' + ask.status, ask.status);
  }

  /** Lấy chữ đã dịch; thiếu khoá thì trả về chữ thay thế chứ không in khoá ra màn hình. */
  private text(key: string, fallback: string = ''): string {
    const value = this.translate.instant(key);
    return value === key ? fallback : value;
  }

  private parse(value: string | null): Date | null {
    if (!value) {
      return null;
    }
    const at = new Date(value);
    return Number.isNaN(at.getTime()) ? null : at;
  }

  private lang(): string {
    return (this.translate.currentLang ?? '').startsWith('en') ? 'en' : 'vi';
  }

  private locale(): string {
    return this.lang() === 'en' ? 'en-GB' : 'vi-VN';
  }
}
