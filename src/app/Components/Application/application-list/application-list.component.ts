// Hồ sơ đã nộp: một màn danh sách, một màn chi tiết.
//
// /applications là danh sách, /applications/12 là một đơn chiếm cả trang. Khung
// chi tiết ở đây chở cả tờ CV đã nộp, nên nửa màn là quá hẹp: tờ CV phải thu
// nhỏ tới mức không đọc nổi thứ chính mình đã gửi đi.
//
// Bộ lọc của danh sách nằm trong chính đường dẫn, nên bấm quay lại trình duyệt
// hay bấm đường về trên màn chi tiết đều trả đúng danh sách người ta rời đi.
//
// Câu hỏi của màn này là "đơn của tôi đang ở đâu", nên thứ lớn nhất trong khung
// chi tiết là vạch tiến trình trạng thái, không phải nội dung tin.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, effect, ElementRef, HostListener, OnDestroy, OnInit, ViewChild} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {DomSanitizer, SafeHtml} from '@angular/platform-browser';
import {ActivatedRoute, Params, Router, RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {map, Observable} from 'rxjs';
import {
  AiAssessment,
  Application,
  ApplicationFilter,
  ApplicationHistory,
  ApplicationOffer,
  ApplicationStatus,
  STATUS_TRACK
} from '../../../Models/application';
import {Lookup} from '../../../Models/lookup';
import {ResponseBackend} from '../../../Models/response';
import {ResumeSource, ResumeSourceFile, ResumeSummary, ResumeVersion, toResumeContent} from '../../../Models/resume';
import {CvSourceFileComponent, isPdfFile} from '../../Cv/cv-source-file/cv-source-file.component';
import {ApplicationService} from '../../../Services/applicationService';
import {ChatService} from '../../../Services/chatService';
import {ChatConversation} from '../../../Models/chat';
import {LookupService} from '../../../Services/lookupService';
import {NotificationHub} from '../../../Services/notificationHub';
import {renderResume} from '../../../Services/resumeRenderer';
import {ResumeService} from '../../../Services/resumeService';
import {dayEndIso, dayStartIso} from '../../../Services/searchBody';
import {TokenService} from '../../../Services/tokenService';
import {ToastService} from '../../../Services/toastService';
import {ComboboxComponent, ComboOption} from '../../Share/combobox/combobox.component';
import {MenuComponent} from '../../Share/menu/menu.component';
import {OfferCardComponent} from '../offer-card/offer-card.component';
import {StatusTrackComponent} from '../status-track/status-track.component';
import {DatePickerComponent} from '../../Share/date-picker/date-picker.component';
import {formatDate, formatDateTime} from '../../../Services/dateFormat';
import {isAiPending, PendingPoller} from '../../../Services/aiAssessment';
import {AiBadgeComponent} from '../ai-badge/ai-badge.component';
import {AiReviewComponent} from '../ai-review/ai-review.component';

const PAGE_SIZE = 20;
/** Nhớ bộ lọc của danh sách, để đường về từ màn chi tiết trả đúng chỗ đã rời. */
const LIST_QUERY_KEY = 'apps.filters';
/** Khổ A4 ở 96dpi, đúng khổ mà mẫu CV của backend dựng theo. */
const PAGE_W = 794;
const PAGE_H = 1123;
/** Số CV tối đa nạp vào ô đổi CV — nhiều hơn thế thì ô chọn cũng không đọc nổi. */
const RESUME_LIMIT = 50;
/**
 * Sau khi đổi CV, response có thể chưa kịp có aiAssessment (lượt chấm được xếp
 * khi giao dịch lưu đơn xong). Chờ thêm chừng ấy lượt tải lại cho PENDING hiện
 * ra; quá thì thôi — đơn không có lượt chấm nào thì không polling mãi.
 */
const AWAIT_AI_TICKS = 5;
/** Một tham chiếu cố định, để ô AI không thấy "đầu vào mới" ở mỗi vòng kiểm tra. */
const AI_PENDING: AiAssessment = {status: 'PENDING'};

type SheetState = 'loading' | 'ready' | 'none';

/** Bản lưu đã là một trang hoàn chỉnh hay chỉ là mảnh HTML trần. */
const SHEET_DOC = /<html|<style/i;

/**
 * Bọc mảnh HTML trần thành một tờ giấy đọc được.
 *
 * CV nộp từ màn sửa mang theo cả khung mẫu lẫn thẻ style của nó; nhưng CV nào
 * được đổ thẳng vào cơ sở dữ liệu thì phần html chỉ là mấy thẻ section không
 * có lấy một dòng style — để nguyên thì nhà tuyển dụng nhìn thấy một mớ chữ
 * Times dính sát mép giấy. Lớp bọc này không đụng tới CV dựng đủ khung.
 */
function wrapSheet(fragment: string): string {
  return '<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>'
    + 'body{margin:0;padding:48px 56px;font:14px/1.6 "Segoe UI",Arial,sans-serif;color:#12190B}'
    + 'h1{font-size:24px;margin-bottom:4px}'
    + 'h2{font-size:14px;margin:22px 0 6px;padding-bottom:4px;'
    + 'border-bottom:1px solid #E2E8DA;color:#3F6212;text-transform:uppercase;letter-spacing:.06em}'
    + 'p{margin:3px 0}'
    + '</style></head><body>' + fragment + '</body></html>';
}

/** CV đã nộp. Đơn nộp bằng CV tải lên có thêm thông tin tệp gốc. */
interface SubmittedResume extends ResumeVersion {
  resumeSource?: ResumeSource;
  sourceFile?: ResumeSourceFile | null;
}

@Component({
  selector: 'app-application-list',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, RouterLink, MenuComponent, OfferCardComponent,
    CvSourceFileComponent, StatusTrackComponent, DatePickerComponent, ComboboxComponent,
    AiBadgeComponent, AiReviewComponent],
  templateUrl: './application-list.component.html',
  styleUrl: './application-list.component.scss'
})
export class ApplicationListComponent implements OnInit, OnDestroy {

  items: Application[] = [];
  selectedId: number = 0;
  /** Bản đầy đủ của đơn đang chọn: có thêm lịch sử và các lần nộp trước. */
  detail: Application | null = null;
  /** Đơn mà bản đầy đủ trên thuộc về, để câu trả lời chậm không rơi sang đơn khác. */
  private detailFor: number = 0;

  loading: boolean = true;
  failed: boolean = false;

  keyword: string = '';
  /** Từ khoá của lần tìm gần nhất, không phải chữ đang gõ trong ô. */
  searched: string = '';
  /** Trạng thái đang lọc; rỗng là xem tất cả. */
  picked: ApplicationStatus[] = [];
  /**
   * Khoảng ngày nộp, dạng YYYY-MM-DD của ô chọn ngày. Giữ ở dạng ngày chứ không
   * phải Instant để đường dẫn đọc được bằng mắt; đổi sang Instant lúc gửi.
   */
  dateFrom: string = '';
  dateTo: string = '';

  page: number = 0;
  totalPages: number = 0;
  totalItems: number = 0;

  /** Đánh số lần tải để kết quả của lần trước không rơi vào danh sách mới. */
  private loadToken: number = 0;

  /** Đường dẫn có mã đơn thì đây là màn chi tiết, không thì là màn danh sách. */
  isDetail: boolean = false;
  /** Bộ lọc của danh sách vừa rời, gắn vào đường về trên màn chi tiết. */
  backQuery: Params = {};

  // ---------- CV đã nộp ----------

  cvHtml: SafeHtml | null = null;
  cvState: SheetState = 'none';
  /** Tệp gốc của đơn nộp bằng CV tải lên. Đơn khác, kể cả đơn nộp trước đây, là null. */
  cvFile: ResumeSourceFile | null = null;
  cvFileFailed: boolean = false;
  /**
   * Snapshot CV của đơn đang mở, đúng bản AI đã chấm. Dùng để biết mỗi nhận
   * xét (reviews[].key) nói về mục nào; KHÔNG dùng CV hiện tại trong tài khoản.
   */
  cvSnapshot: ResumeVersion | null = null;
  /** Tỉ lệ thu tờ A4 cho vừa bề ngang khung, đo bằng mã chứ không đặt cứng. */
  cvScale: number = 1;
  sheetHeight: number = 0;
  private fitQueued: boolean = false;

  @ViewChild('sheetBox') sheetBox?: ElementRef<HTMLElement>;

  // Rút đơn là việc không lấy lại được: khi khung hỏi lại mở ra, đưa con trỏ
  // vào chính nó để trình đọc màn hình đọc lời cảnh báo, không thì người dùng
  // bàn phím không biết vừa có ai hỏi gì.
  @ViewChild('withdrawPanel') set withdrawPanel(panel: ElementRef<HTMLElement> | undefined) {
    panel?.nativeElement.focus();
  }

  // ---------- Đổi CV và rút đơn ----------

  changeOpen: boolean = false;
  changeResumeId: number = 0;
  myResumes: ResumeSummary[] = [];
  resumesLoaded: boolean = false;

  withdrawOpen: boolean = false;
  withdrawReason: string = '';

  /** Đang chạy một lệnh ghi; khoá mọi nút để không bấm hai lần. */
  busy: boolean = false;

  /** Danh mục lý do từ chối, để đổi mã backend trả về thành chữ đọc được. */
  private reasons: {[code: string]: string} = {};

  tokenService: TokenService = new TokenService();

  /** Số dải giữ chỗ lúc danh sách đang tải. */
  readonly ghosts: number[] = [0, 1, 2, 3];
  /** Dải lọc: năm bước của vạch tiến trình cộng hai điểm dừng. */
  readonly tabs: ApplicationStatus[] = [...STATUS_TRACK, 'REJECTED', 'WITHDRAWN'];

  constructor(private http: HttpClient,
              private route: ActivatedRoute,
              private router: Router,
              private sanitizer: DomSanitizer,
              private toast: ToastService,
              private translate: TranslateService,
              private hub: NotificationHub,
              private chat: ChatService) {
    // Nhà tuyển dụng gửi hoặc sửa đề nghị ở phía họ. Không nghe dòng realtime
    // thì người dùng ngồi trước một trang nói "đang chuẩn bị đề nghị" trong
    // lúc lời đề nghị đã nằm sẵn ở backend. Thông báo nào trỏ đúng đơn đang mở
    // thì đọc lại đơn — không đọc lại tờ CV, nó không đổi theo việc này.
    effect(() => {
      const fresh = this.hub.incoming();
      if (!fresh || !this.isDetail || !this.selectedId) {
        return;
      }
      if (fresh.targetType !== 'APPLICATION' || fresh.targetId !== this.selectedId) {
        return;
      }
      if (!fresh.type.startsWith('OFFER_') && !fresh.type.startsWith('APPLICATION_')) {
        return;
      }
      this.refresh(this.selectedId);
    });
  }

  // ---------- Chấm CV bằng AI ----------

  /** Tải lại khi còn đơn đang chấm; xem PendingPoller. */
  readonly aiPoller: PendingPoller = new PendingPoller(() => this.aiTick());
  /** Vừa đổi CV: chờ lượt chấm mới hiện ra dù response chưa có aiAssessment. */
  private awaitingAi: boolean = false;
  private awaitTicks: number = 0;

  applicationService: ApplicationService = new ApplicationService(this.http);
  resumeService: ResumeService = new ResumeService(this.http);
  lookupService: LookupService = new LookupService(this.http);

  ngOnInit() {
    if (this.isGuest) {
      this.loading = false;
      return;
    }
    this.loadReasons();

    // /applications và /applications/:id là hai route khác nhau nên Angular dựng lại
    // thành phần mỗi lần qua lại giữa chúng; ảnh chụp đủ để biết đang ở màn nào.
    const id = Number(this.route.snapshot.paramMap.get('id') ?? 0);
    if (id) {
      this.isDetail = true;
      this.backQuery = this.recallFilters();

      // NHƯNG /applications/1 sang /applications/2 là CÙNG một route: Angular dùng lại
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
        // Đơn khác: chuyện "vừa đổi CV" của đơn trước không còn liên quan.
        this.awaitingAi = false;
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

  ngOnDestroy(): void {
    this.aiPoller.stop();
  }

  /** Bộ lọc nằm trong đường dẫn: chia được cho người khác, quay lại được. */
  private readFilters(): void {
    const query = this.route.snapshot.queryParamMap;
    this.keyword = query.get('q') ?? '';
    this.picked = (query.get('s') ?? '').split(',')
      .filter(value => this.tabs.includes(value as ApplicationStatus)) as ApplicationStatus[];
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

  // Khung hẹp lại thì tờ CV phải thu theo. Dùng HostListener để Angular tự gỡ
  // bộ nghe khi rời màn, không để mỗi lần vào màn bỏ lại một bộ nghe chết.
  @HostListener('window:resize')
  onResize(): void {
    this.scheduleFit();
  }

  // Esc đóng khung hỏi lại, giống mọi hộp thoại khác. Không chạm tới gì đang
  // gửi đi: bấm Esc giữa chừng không huỷ được lệnh đã bay.
  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.busy) {
      this.closePanels();
    }
  }

  get isGuest(): boolean {
    return !this.tokenService.isLoggedIn();
  }

  goLogin(): void {
    this.router.navigate(['/login']);
  }

  private loadReasons(): void {
    this.lookupService.getLookup('APPLICATION_REJECTION_REASON').subscribe({
      next: (response: ResponseBackend) => {
        for (const row of (response.data ?? []) as Lookup[]) {
          this.reasons[row.code] = row.name;
        }
      },
      error: () => {
      }
    });
  }

  // ---------- Danh sách ----------

  search(): void {
    const token = ++this.loadToken;
    this.loading = true;
    this.failed = false;
    this.searched = this.keyword.trim();
    this.writeFilters();
    // Danh sách mới: lượt tải lại của danh sách cũ (nếu đang bay) bỏ đi.
    this.aiPoller.reset();

    this.applicationService.searchApplications(this.listFilter()).subscribe({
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
        this.watchAi();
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

  /** Bộ lọc của lần tìm gần nhất (searched, không phải chữ đang gõ). */
  private listFilter(): ApplicationFilter {
    return {
      page: this.page,
      size: PAGE_SIZE,
      keyword: this.searched,
      // Mảng rỗng và null khác nhau với backend, nên không lọc thì gửi null
      // (ApplicationService gọt hẳn trường null khỏi thân lệnh).
      statuses: this.picked.length ? this.picked : null,
      appliedFrom: dayStartIso(this.dateFrom),
      appliedTo: dayEndIso(this.dateTo)
    };
  }

  private fail(message: string): void {
    this.failed = true;
    this.items = [];
    this.detail = null;
    this.selectedId = 0;
    this.toast.error(message);
  }

  onSearch(): void {
    this.page = 0;
    this.search();
  }

  toggleStatus(status: ApplicationStatus): void {
    const at = this.picked.indexOf(status);
    if (at >= 0) {
      this.picked.splice(at, 1);
    } else {
      this.picked.push(status);
    }
    this.page = 0;
    this.search();
  }

  isPicked(status: ApplicationStatus): boolean {
    return this.picked.includes(status);
  }

  get hasFilter(): boolean {
    return !!this.searched || !!this.picked.length || !!this.dateFrom || !!this.dateTo;
  }

  /**
   * Đổi một đầu của khoảng ngày. Chọn ngược (từ sau đến) thì đổi chỗ hai đầu
   * thay vì gửi một khoảng rỗng mà backend chỉ trả về danh sách trống.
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

  /** Lấy bản đầy đủ của một đơn cùng với bản CV đã nộp kèm nó. */
  private pick(id: number): void {
    this.selectedId = id;
    this.detail = null;
    this.detailFor = 0;
    this.loading = true;
    this.failed = false;
    this.closePanels();
    this.aiPoller.reset();

    this.applicationService.getApplication(id).subscribe({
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
        this.detail = response.data as Application;
        this.detailFor = id;
        this.scheduleFit();
        this.watchAi();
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

    this.loadResume(id);
  }

  // ---------- Nhắn tin nhà tuyển dụng ----------

  /** Đang mở hội thoại: khoá nút để không gửi hai lệnh. */
  chatOpening: boolean = false;

  /**
   * Mở (hoặc lấy lại) hội thoại với nhà tuyển dụng từ CHÍNH đơn này, rồi sang
   * màn Tin nhắn. Mỗi cặp ứng viên – nhà tuyển dụng chỉ có một hội thoại, nên
   * bấm từ đơn khác của cùng công ty vẫn về đúng cuộc cũ.
   */
  openChat(): void {
    const row = this.detail;
    if (!row || this.chatOpening) {
      return;
    }
    this.chatOpening = true;
    this.chat.openFromApplication(row.id).subscribe({
      next: (response: ResponseBackend) => {
        this.chatOpening = false;
        const conversation = response?.data as ChatConversation | undefined;
        if (!response?.success || !conversation?.id) {
          this.toast.error(response?.message || this.translate.instant('chat.openFailed'));
          return;
        }
        this.chat.upsertConversation(conversation);
        this.router.navigate(['/messages'], {queryParams: {c: conversation.id}});
      },
      error: (error: HttpErrorResponse) => {
        this.chatOpening = false;
        this.toast.error(error.status === 404
          ? this.translate.instant('chat.openNotFound')
          : (error.error?.message || this.translate.instant('chat.openFailed')));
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
   * Bản CV đúng như lúc nộp. Backend giữ sẵn HTML đã dựng cho hầu hết đơn; đơn
   * nào không có thì dựng lại từ khung mẫu cộng nội dung.
   *
   * bypassSecurityTrust là bắt buộc: bộ lọc của Angular cắt mất thẻ <style>
   * của mẫu, mà toàn bộ bố cục tờ CV nằm ở đó. Bù lại iframe để sandbox rỗng
   * nên nội dung chạy ở origin riêng và không có quyền chạy script.
   */
  private loadResume(id: number): void {
    this.cvHtml = null;
    this.cvSnapshot = null;
    this.cvState = 'loading';
    this.cvFile = null;
    this.cvFileFailed = false;

    this.applicationService.getApplicationResume(id).subscribe({
      next: (response: ResponseBackend) => {
        if (id !== this.selectedId) {
          return;
        }
        const content = response.data as SubmittedResume;
        this.cvSnapshot = response.success && content ? content : null;
        this.cvFile = response.success && content?.resumeSource === 'UPLOADED' && content.sourceFile?.filePath
          ? content.sourceFile
          : null;
        const html = this.sheetHtml(content);
        if (!response.success || !html) {
          this.cvState = 'none';
          return;
        }
        this.cvHtml = this.sanitizer.bypassSecurityTrustHtml(html);
        this.cvState = 'ready';
        this.scheduleFit();
      },
      error: () => {
        if (id === this.selectedId) {
          this.cvState = 'none';
        }
      }
    });
  }

  get showCvFile(): boolean {
    return !!this.cvFile && !this.cvFileFailed;
  }

  /** PDF xem được tại chỗ nên thay hẳn tờ HTML; DOCX thì tờ HTML vẫn là thứ đọc được. */
  get showSheet(): boolean {
    return this.cvState === 'ready' && !(this.showCvFile && isPdfFile(this.cvFile));
  }

  /** Tờ HTML đang đứng thay tệp gốc: phải nói rõ nó có thể khác tệp đã nộp. */
  get sheetIsFallback(): boolean {
    return !!this.cvFile && this.showSheet;
  }

  onCvFileFailed(): void {
    this.cvFileFailed = true;
    // Tờ HTML vừa hiện lại nên chưa đo được bề ngang.
    this.scheduleFit();
  }

  retryCvFile(): void {
    this.cvFileFailed = false;
  }

  private sheetHtml(content: ResumeVersion | null): string {
    if (!content) {
      return '';
    }
    const saved = content.html?.trim();
    if (saved) {
      return SHEET_DOC.test(saved) ? saved : wrapSheet(saved);
    }
    return content.templateHtml
      ? renderResume(content.templateHtml, toResumeContent(content))
      : '';
  }

  /**
   * Thu tờ A4 cho vừa bề ngang khung. CSS không chia được độ dài cho độ dài nên
   * tỉ lệ phải đo bằng mã; đo một lần mỗi khung hình để đổi cỡ cửa sổ không
   * chạy hàng trăm lần.
   */
  private scheduleFit(): void {
    if (this.fitQueued) {
      return;
    }
    this.fitQueued = true;
    requestAnimationFrame(() => {
      this.fitQueued = false;
      this.fit();
    });
  }

  private fit(): void {
    const box = this.sheetBox?.nativeElement;
    if (!box) {
      return;
    }
    const width = box.clientWidth;
    if (!width) {
      return;
    }
    this.cvScale = Math.min(1, width / PAGE_W);
    // transform: scale không lấy lại chỗ thừa, nên chiều cao chỗ chứa phải tự đặt.
    this.sheetHeight = Math.round(PAGE_H * this.cvScale);
  }

  // ---------- Đổi CV ----------

  /** Lựa chọn cho ô đổi CV: giá trị là id dạng SỐ, như [ngValue] của ô chọn cũ. */
  get resumeOptions(): ComboOption[] {
    const primary = this.translate.instant('cvList.primary');
    return this.myResumes.map(cv => ({value: cv.id, label: cv.title + (cv.primary ? ' · ' + primary : '')}));
  }

  /** CV đang chọn là CV tải lên: đổi sang nó thì tệp gốc được chia sẻ, phải nói trước. */
  get changeIsUploaded(): boolean {
    return this.myResumes.find(row => row.id === this.changeResumeId)?.resumeSource === 'UPLOADED';
  }

  openChange(): void {
    this.withdrawOpen = false;
    this.changeOpen = true;
    this.changeResumeId = this.detail?.resumeId ?? 0;
    if (this.resumesLoaded) {
      return;
    }
    this.resumeService.searchResumes(0, RESUME_LIMIT, '').subscribe({
      next: (response: ResponseBackend) => {
        this.resumesLoaded = true;
        this.myResumes = (response.data?.items ?? []) as ResumeSummary[];
      },
      error: () => {
        this.resumesLoaded = true;
        this.myResumes = [];
      }
    });
  }

  submitChange(): void {
    const row = this.detail;
    if (!row || this.busy) {
      return;
    }
    if (!this.changeResumeId || this.changeResumeId === row.resumeId) {
      this.closePanels();
      return;
    }
    this.busy = true;
    this.applicationService.changeResume(row.id, this.changeResumeId, row.version).subscribe({
      next: (response: ResponseBackend) => {
        this.busy = false;
        if (!response.success) {
          this.toast.error(response.message);
          return;
        }
        this.closePanels();
        this.toast.success(response.message);
        // Backend xoá đánh giá cũ và chấm lại từ PENDING. pick() bỏ ngay bản
        // đơn cũ (cùng reviews của nó) rồi đọc lại cả đơn lẫn snapshot CV, nên
        // nhận xét của CV cũ không bao giờ bị ghép vào CV mới.
        this.awaitingAi = true;
        this.awaitTicks = 0;
        // Đổi CV làm version của đơn tăng lên, nên phải đọc lại cả đơn lẫn tờ CV.
        this.pick(row.id);
      },
      error: (error: HttpErrorResponse) => {
        this.busy = false;
        this.onWriteError(error, row.id);
      }
    });
  }

  // ---------- Rút đơn ----------

  openWithdraw(): void {
    this.changeOpen = false;
    this.withdrawOpen = true;
    this.withdrawReason = '';
  }

  /**
   * Rút đơn. Gửi kèm version đọc được lần gần nhất: đơn đã đổi ở nơi khác thì
   * backend từ chối thay vì rút nhầm một đơn đã sang trạng thái khác.
   *
   * Lý do không bắt buộc, nhưng gửi chuỗi rỗng thì nhà tuyển dụng thấy một ô
   * trống vô nghĩa, nên không nhập gì thì không gửi trường đó đi.
   */
  submitWithdraw(): void {
    const row = this.detail;
    if (!row || this.busy) {
      return;
    }
    this.busy = true;
    this.applicationService.withdraw(row.id, this.withdrawReason.trim(), row.version).subscribe({
      next: (response: ResponseBackend) => {
        this.busy = false;
        if (!response.success) {
          this.toast.error(response.message);
          return;
        }
        this.closePanels();
        this.toast.success(response.message);
        // Chỉ còn một màn phải vẽ lại, và tờ CV không đổi theo việc rút đơn,
        // nên đọc lại tại chỗ thay vì dựng lại cả khung.
        this.refresh(row.id);
      },
      error: (error: HttpErrorResponse) => {
        this.busy = false;
        this.onWriteError(error, row.id);
      }
    });
  }

  /**
   * Vì sao không rút được. Backend chỉ trả canWithdraw, không nói lý do, nên
   * suy từ trạng thái: ba trạng thái cuối là đã xong chuyện, không còn gì để rút.
   */
  get noWithdrawWhy(): string {
    const row = this.detail;
    if (!row || row.canWithdraw) {
      return '';
    }
    const key = 'apps.cannotWithdraw.' + row.status;
    const text = this.translate.instant(key);
    return text === key ? '' : text;
  }

  closePanels(): void {
    this.changeOpen = false;
    this.withdrawOpen = false;
  }

  /**
   * Lệnh ghi hỏng. Gần như lần nào cũng vì đơn đã đổi ở nơi khác kể từ lần đọc
   * này — nhà tuyển dụng chuyển trạng thái, hoặc chính người dùng mở hai tab —
   * nên số bản trong tay đã cũ và bấm lại cũng hỏng tiếp. Đọc lại đơn ngay,
   * nhưng không đóng khung đang mở để chữ vừa gõ không mất.
   *
   * Backend báo trường hợp này bằng nhiều mã khác nhau: đơn đã khép lại thì
   * trả 400 chứ không phải 409, nên không lọc theo mã mà đọc lại trong mọi lỗi.
   */
  private onWriteError(error: HttpErrorResponse, id: number): void {
    this.toast.error(error.error?.message ?? this.translate.instant('common.systemError'));
    this.refresh(id);
  }

  /** Đọc lại đơn tại chỗ: cập nhật số bản và quyền, không đụng tới tờ CV. */
  private refresh(id: number): void {
    this.applicationService.getApplication(id).subscribe({
      next: (response: ResponseBackend) => {
        if (id !== this.selectedId || !response.success || !response.data) {
          return;
        }
        const row = response.data as Application;
        this.detail = row;
        this.detailFor = id;
        // Việc vừa định làm nay không làm được nữa thì khung hỏi lại cũng không
        // còn nghĩa gì: đóng nó đi thay vì để người dùng bấm lần nữa cho hỏng tiếp.
        this.withdrawOpen = this.withdrawOpen && row.canWithdraw;
        this.changeOpen = this.changeOpen && row.canChangeResume;
        this.scheduleFit();
        this.watchAi();
      },
      error: () => {
      }
    });
  }

  // ---------- Chấm CV bằng AI: tải lại khi đang chấm ----------

  /**
   * Còn thứ đang chấm trên màn đang mở không. Danh sách: một hàng PENDING là
   * đủ. Chi tiết: đơn PENDING, hoặc vừa đổi CV mà lượt chấm chưa kịp hiện ra.
   */
  get aiPending(): boolean {
    if (!this.isDetail) {
      return this.items.some(row => isAiPending(row.aiAssessment));
    }
    const ai = this.detail?.aiAssessment;
    return !!this.detail && (isAiPending(ai) || (this.awaitingAi && !ai?.status));
  }

  /** Vừa đổi CV và lượt chấm mới chưa hiện ra: màn chi tiết nói "đang đánh giá". */
  get aiShown(): AiAssessment | null {
    const ai = this.detail?.aiAssessment;
    if (ai?.status) {
      return ai;
    }
    return this.awaitingAi ? AI_PENDING : null;
  }

  private watchAi(): void {
    if (this.detail?.aiAssessment?.status) {
      this.awaitingAi = false;
    }
    this.aiPoller.watch(this.aiPending);
  }

  /**
   * Một lượt tải lại. Chỉ cập nhật phần chấm AI tại chỗ, không dựng lại màn:
   * khung đang mở, chữ đang gõ và vị trí cuộn đều giữ nguyên.
   */
  private aiTick(): Observable<boolean> {
    if (this.isDetail) {
      const id = this.selectedId;
      return this.applicationService.getApplication(id).pipe(map((response: ResponseBackend) => {
        const fresh = response?.data as Application | undefined;
        if (id === this.selectedId && this.detail?.id === id && response?.success && fresh) {
          if (fresh.version !== this.detail.version) {
            // Đơn đã đổi ở nơi khác trong lúc chờ: lấy cả bản mới như refresh().
            this.detail = fresh;
            this.withdrawOpen = this.withdrawOpen && fresh.canWithdraw;
            this.changeOpen = this.changeOpen && fresh.canChangeResume;
          } else {
            this.detail.aiAssessment = fresh.aiAssessment;
          }
        }
        if (this.detail?.aiAssessment?.status || ++this.awaitTicks >= AWAIT_AI_TICKS) {
          this.awaitingAi = false;
        }
        return this.aiPending;
      }));
    }
    const token = this.loadToken;
    return this.applicationService.searchApplications(this.listFilter()).pipe(map((response: ResponseBackend) => {
      if (token === this.loadToken && response?.success) {
        const fresh = new Map<number, Application>();
        for (const row of (response.data?.items ?? []) as Application[]) {
          fresh.set(row.id, row);
        }
        for (const row of this.items) {
          const next = fresh.get(row.id);
          if (next) {
            row.aiAssessment = next.aiAssessment;
          }
        }
      }
      return this.aiPending;
    }));
  }

  // ---------- Lời đề nghị làm việc ----------
  //
  // Thẻ đề nghị là một thành phần riêng (app-offer-card): nó mang theo đồng hồ
  // đếm ngược, hai khung hỏi lại và một bộ màu trạng thái riêng, nhồi hết vào
  // màn này thì bảng kiểu của màn vượt ngưỡng 10 kB mà Angular đặt cho một
  // thành phần. Ở đây chỉ còn hai lệnh gọi API.

  /** Nội dung đề nghị, hoặc null khi nhà tuyển dụng chưa gửi. */
  get offer(): ApplicationOffer | null {
    return this.detail?.offer ?? null;
  }

  /**
   * Đơn đã sang bước đề nghị nhưng tờ nội dung chưa tới.
   *
   * Xảy ra khi nhà tuyển dụng đánh giá buổi phỏng vấn là Đạt với bước sau là
   * đề nghị: trạng thái đơn đi trước, nội dung tới sau. Không nói gì thì trang
   * này chỉ có một cái tên trạng thái và không ai hiểu phải làm gì.
   */
  get offerComing(): boolean {
    return this.detail?.status === 'OFFER' && !this.offer;
  }

  /**
   * Nhận việc. Đơn sang đã tuyển, lời đề nghị sang đã chấp nhận.
   *
   * Gửi kèm offerVersion là số bản của ĐỀ NGHỊ (không phải của đơn): nhà tuyển
   * dụng vừa sửa lương hay đổi ngày thì backend trả 409 thay vì cho nhận một
   * tờ nội dung đã lỗi thời. onWriteError đọc lại đơn ngay, nên lần bấm sau là
   * bấm vào nội dung mới.
   */
  submitAccept(): void {
    const row = this.detail;
    const offer = this.offer;
    if (!row || !offer || this.busy) {
      return;
    }
    this.busy = true;
    this.applicationService.acceptOffer(row.id, offer.version).subscribe({
      next: (response: ResponseBackend) => {
        this.busy = false;
        if (!response.success) {
          this.toast.error(response.message);
          return;
        }
        this.toast.success(response.message);
        this.refresh(row.id);
      },
      error: (error: HttpErrorResponse) => {
        this.busy = false;
        this.onWriteError(error, row.id);
      }
    });
  }

  /**
   * Từ chối đề nghị. Đơn sang bị từ chối với lý do "ứng viên từ chối đề nghị",
   * và như mọi đơn đã khép lại, phải chờ mười bốn ngày mới nộp lại tin này được.
   *
   * Lý do không bắt buộc; không nhập gì thì không gửi trường đó đi.
   */
  submitDecline(reason: string): void {
    const row = this.detail;
    const offer = this.offer;
    if (!row || !offer || this.busy) {
      return;
    }
    this.busy = true;
    this.applicationService.declineOffer(row.id, offer.version, reason.trim()).subscribe({
      next: (response: ResponseBackend) => {
        this.busy = false;
        if (!response.success) {
          this.toast.error(response.message);
          return;
        }
        this.toast.success(response.message);
        this.refresh(row.id);
      },
      error: (error: HttpErrorResponse) => {
        this.busy = false;
        this.onWriteError(error, row.id);
      }
    });
  }

  // ---------- Đổi dữ liệu thành chữ đọc được ----------

  /** URL logo đã tải hỏng. Chỉ sống trong một màn, đúng tầm nó cần. */
  private brokenLogos: Set<string> = new Set<string>();

  companyName(row: Application): string {
    return row.company?.tradeName || row.company?.name || '';
  }

  /**
   * Số đợt tuyển nêu trên hàng ("Đợt 2"), 0 là khỏi nêu. Lấy thẳng
   * recruitmentRound của đơn — có thì nêu, kể cả Đợt 1, để hàng danh sách khớp
   * với màn chi tiết và màn lịch phỏng vấn. Không có thì không đoán.
   */
  roundOf(row: Application): number {
    const round = row.recruitmentRound ?? 0;
    return Number.isInteger(round) && round > 0 ? round : 0;
  }

  isVerified(row: Application): boolean {
    return row.company?.verificationStatus === 'VERIFIED';
  }

  /**
   * Địa chỉ logo công ty, hoặc rỗng nếu không có gì để hiện.
   *
   * Backend trả địa chỉ tuyệt đối trỏ vào /files/{id}/download, và lệnh đó
   * CÔNG KHAI — không cần token, nên thẻ <img> dùng thẳng được. Nhưng có mã
   * tệp đã chết (/files/9/download trả 404), nên URL nào tải hỏng thì nhớ lại
   * và thôi trả về: ô ảnh vỡ của trình duyệt trông như lỗi ứng dụng, còn hai
   * chữ cái thì trông như một quyết định.
   */
  logoUrl(row: Application): string {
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
  initials(row: Application): string {
    const parts = this.companyName(row).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) {
      return '?';
    }
    const first = parts[0].charAt(0);
    const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
    return (first + last).toUpperCase();
  }

  statusText(status: string | null): string {
    if (!status) {
      return '';
    }
    const key = 'apps.status.' + status;
    const text = this.translate.instant(key);
    return text === key ? status : text;
  }

  /** Đơn đã dừng hẳn: bị từ chối hoặc tự rút. */
  isClosed(row: Application | null): boolean {
    return row?.status === 'REJECTED' || row?.status === 'WITHDRAWN';
  }

  // Vạch tiến trình tự tính bước của nó (app-status-track, applicationTrack.ts).

  /** Lý do từ chối: đổi mã sang chữ bằng danh mục, mã lạ thì hiện nguyên mã. */
  reasonText(code: string | null): string {
    if (!code) {
      return '';
    }
    return this.reasons[code] ?? code;
  }

  historyText(step: ApplicationHistory): string {
    if (step.action === 'STATUS_CHANGED' && step.toStatus) {
      return this.translate.instant('apps.history.STATUS_CHANGED', {status: this.statusText(step.toStatus)});
    }
    const key = 'apps.history.' + step.action;
    const text = this.translate.instant(key);
    return text === key ? step.action : text;
  }

  actorText(step: ApplicationHistory): string {
    if (step.actorName) {
      return step.actorName;
    }
    const key = 'apps.actor.' + (step.actorType ?? '');
    const text = this.translate.instant(key);
    return text === key ? '' : text;
  }

  /** dd/MM/yyyy, ghép tay nên không đổi theo ngôn ngữ trình duyệt. */
  dateText(value: string | null): string {
    return formatDate(value);
  }

  /** dd/MM/yyyy HH:mm. */
  timeText(value: string | null): string {
    return formatDateTime(value);
  }
}
