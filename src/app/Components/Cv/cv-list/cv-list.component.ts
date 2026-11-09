// Danh sách CV của người dùng: chọn bên trái, xem và làm việc với bản đó bên phải.
//
// Tờ CV là nội dung chính nên nó hiện ở khổ A4 đúng tỉ lệ 1:1, đọc được chữ.
// Thanh chọn bên trái chỉ mang ảnh tí hon đủ để nhận ra mẫu bằng màu và hình dáng.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, ElementRef, HostListener, OnInit, ViewChild} from '@angular/core';
import {DomSanitizer, SafeHtml} from '@angular/platform-browser';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Params, Router, RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {ResponseBackend} from '../../../Models/response';
import {
  ResumeContent,
  ResumeDetail,
  ResumeSource,
  ResumeSourceFile,
  ResumeSummary,
  ResumeTemplate,
  ResumeVersion,
  toResumeContent
} from '../../../Models/resume';
import {FileLimits, FileService} from '../../../Services/fileService';
import {renderResume} from '../../../Services/resumeRenderer';
import {ResumeService} from '../../../Services/resumeService';
import {isFilled} from '../../../Services/resumeValidator';
import {createdRange, dayStartIso} from '../../../Services/searchBody';
import {ToastService} from '../../../Services/toastService';
import {MenuComponent} from '../../Share/menu/menu.component';
import {CvSourceFileComponent} from '../cv-source-file/cv-source-file.component';

const PAGE_SIZE = 12;
/**
 * Lấy hết rồi chia thẻ và chia trang tại FE. API đã lọc được resumeSource,
 * nhưng thẻ nào cũng phải hiện số CV của CẢ HAI thẻ và tự nhảy sang thẻ kia khi
 * thẻ đang mở trống — lọc ở backend thì mất nửa con số đó, phải gọi thêm lệnh.
 * Mỗi người có tối đa 20 CV nên mức tối đa 100 của API luôn đủ; còn khoảng ngày
 * tạo thì gửi lên backend để hai thẻ cùng đếm trên một tập đã lọc.
 */
const FETCH_ALL_SIZE = 100;
/** Nhớ ô tìm và trang của danh sách, để đường về từ màn chi tiết trả đúng chỗ. */
const LIST_QUERY_KEY = 'cvList.filters';

/** Khổ A4 ở 96dpi, đúng kích thước mà mẫu CV được dựng theo. */
const PAGE_W = 794;
const PAGE_H = 1123;
/** Khoảng thở dưới tờ CV, để nó không dán vào đáy khung nhìn. */
const BOTTOM_GAP = 24;
/** Dưới ngưỡng này thì tờ CV bé quá, thà cho cuộn. */
const MIN_SCALE = .26;

/**
 * Dự phòng cho lúc chưa lấy được hạn mức thật từ backend. Chỉ dùng để gợi ý
 * cho hộp chọn tệp và để chặn những tệp quá to một cách vô lý; còn danh sách
 * đuôi tệp thì KHÔNG đem ra chặn, vì chặn theo con số đoán là chặn oan những
 * định dạng backend vốn nhận.
 */
const FALLBACK_EXT = ['pdf', 'doc', 'docx'];
const FALLBACK_MAX = 10 * 1024 * 1024;

type ShotState = 'loading' | 'ready' | 'none';

@Component({
  selector: 'app-cv-list',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, RouterLink, MenuComponent, CvSourceFileComponent],
  templateUrl: './cv-list.component.html',
  styleUrl: './cv-list.component.scss'
})
export class CvListComponent implements OnInit {

  /** Mọi CV khớp ô tìm. CV chính đứng đầu, còn lại giữ thứ tự backend trả về. */
  allItems: ResumeSummary[] = [];
  /** Những CV của thẻ và trang đang xem. */
  items: ResumeSummary[] = [];
  tab: ResumeSource = 'BUILDER';
  /** Tệp gốc của CV đang xem ở màn chi tiết. */
  sourceFile: ResumeSourceFile | null = null;
  selectedId: number = 0;

  /** Đường dẫn có mã CV thì đây là màn chi tiết, không thì là màn danh sách. */
  isDetail: boolean = false;
  /** Ô tìm và trang của danh sách vừa rời, gắn vào đường về trên màn chi tiết. */
  backQuery: Params = {};

  shots: {[id: number]: SafeHtml} = {};
  shotState: {[id: number]: ShotState} = {};
  /** Số mục đã có nội dung trên tổng số mục mà mẫu cho phép, ví dụ "6/8". */
  filled: {[id: number]: string} = {};

  loading: boolean = true;
  failed: boolean = false;
  keyword: string = '';
  /** Từ khoá của lần tải gần nhất, không phải chữ đang gõ trong ô tìm. */
  searched: string = '';
  /** Khoảng ngày tạo CV, dạng YYYY-MM-DD của ô chọn ngày; đổi là tải lại ngay. */
  dateFrom: string = '';
  dateTo: string = '';

  page: number = 0;
  totalPages: number = 0;
  totalItems: number = 0;

  confirmId: number = 0;
  busyId: number = 0;

  /** Đang đọc tệp vừa chọn. Khoá cả hai nút ở thanh đầu trong lúc chờ. */
  importing: boolean = false;
  /** Hạn mức tải tệp của backend; null là chưa lấy được, lúc đó dùng dự phòng. */
  limits: FileLimits | null = null;

  private templates: {[code: string]: ResumeTemplate} = {};
  /** Cùng danh mục đó nhưng tra theo revisionId: màn chi tiết chỉ có số này. */
  private byRevision: {[revisionId: number]: ResumeTemplate} = {};
  /** Danh mục mẫu đã về chưa — hỏng cũng tính là về, để thôi chờ. */
  private templatesDone: boolean = false;
  /** HTML mẫu đã lấy, dùng chung cho nhiều CV đi cùng một mẫu. */
  private htmlByTemplate: {[templateId: number]: string} = {};
  /** CV đang chờ danh mục mẫu về để dựng lại hình. */
  private waiting: {id: number; version: ResumeVersion; code: string; token: number}[] = [];

  /**
   * Đánh số lần tải. Bấm trang hoặc tìm kiếm liên tục thì các lệnh lấy chi tiết
   * của lần trước vẫn đang bay; thiếu dấu này là dữ liệu trang cũ rơi vào trang mới.
   */
  private loadToken: number = 0;
  /** Thẻ do người dùng chọn hoặc ghi trên đường dẫn thì không tự đổi sang thẻ khác. */
  private tabChosen: boolean = false;

  constructor(private http: HttpClient,
              private route: ActivatedRoute,
              private router: Router,
              private sanitizer: DomSanitizer,
              private toast: ToastService,
              private translate: TranslateService) {
  }

  resumeService: ResumeService = new ResumeService(this.http);
  fileService: FileService = new FileService(this.http);

  @ViewChild('picker') picker?: ElementRef<HTMLInputElement>;

  /** Tỉ lệ tờ CV, đo ra chứ không đặt cứng. 0 nghĩa là chưa đo xong. */
  sheetScale: number = 0;
  fitted: boolean = false;

  private sheetEl: HTMLElement | null = null;
  private fitQueued: boolean = false;

  // Dải hỏi lại trước khi xoá là một câu hỏi phá hủy: đưa con trỏ vào đúng nút
  // của nó, không thì người dùng bàn phím không biết vừa có ai hỏi gì.
  @ViewChild('confirmFirst') set confirmFirst(button: ElementRef<HTMLButtonElement> | undefined) {
    button?.nativeElement.focus();
    this.scheduleFit();
  }

  @ViewChild('sheet') set sheet(ref: ElementRef<HTMLElement> | undefined) {
    this.sheetEl = ref?.nativeElement ?? null;
    this.scheduleFit();
  }

  @HostListener('window:resize')
  onResize(): void {
    this.scheduleFit();
  }

  /**
   * Đo một lần mỗi khung hình. Gọi thẳng fit() trong vòng kiểm tra thay đổi thì
   * vừa đọc kích thước vừa ghi tỉ lệ trong cùng một nhịp, Angular báo giá trị
   * đổi sau khi đã kiểm.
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

  /**
   * Tỉ lệ để thấy hết tờ CV mà không phải cuộn: lấy cái nhỏ hơn giữa "vừa bề
   * rộng cột" và "vừa chiều cao còn lại của khung nhìn".
   *
   * Phải đo trong mã vì calc() của CSS không chia được độ dài cho độ dài để ra
   * một con số không đơn vị, mà transform: scale() thì cần đúng con số đó.
   */
  private fit(): void {
    const sheet = this.sheetEl;
    if (!sheet) {
      return;
    }
    const column = sheet.parentElement?.clientWidth ?? PAGE_W;
    const byWidth = column / PAGE_W;

    // Khoảng cách từ đỉnh tài liệu tới tờ CV. Tính theo tài liệu chứ không theo
    // khung nhìn, để kết quả không phụ thuộc trang đang cuộn tới đâu.
    const top = sheet.getBoundingClientRect().top + window.scrollY;
    const room = window.innerHeight - top - BOTTOM_GAP;
    const byHeight = room / PAGE_H;

    const next = Math.min(1, Math.max(MIN_SCALE, Math.min(byWidth, byHeight)));

    this.fitted = true;
    if (Math.abs(next - this.sheetScale) > .004) {
      this.sheetScale = next;
    }
  }

  ngOnInit() {
    // Hai route riêng, hai thành phần riêng: Angular dựng lại từ đầu mỗi lần
    // qua lại, nên đọc ảnh chụp là đủ, không phải theo dõi tham số đổi.
    const id = Number(this.route.snapshot.paramMap.get('id') ?? 0);
    if (id) {
      this.isDetail = true;
      this.backQuery = this.recallFilters();
      // Màn chi tiết cũng cần danh mục mẫu: CV không mang HTML thì phải tra
      // mẫu theo revisionId mới dựng lại được bản xem trước. Thiếu lệnh này là
      // hàng chờ không bao giờ được xử và tờ giấy đứng im ở "đang tải".
      this.loadTemplates();
      this.pickOne(id);
      return;
    }

    this.loadTemplates();
    this.loadLimits();
    this.readFilters();
    this.load();
  }

  // ---------- Dựng CV từ tệp ----------

  /**
   * Hỏi hạn mức ngay khi vào màn, không đợi tới lúc bấm. Hỏi lúc bấm thì phải
   * chờ một vòng mạng rồi mới mở được hộp chọn tệp, mà gọi input.click() sau
   * một lượt chờ như thế là trình duyệt coi như không còn cử chỉ người dùng và
   * chặn luôn hộp chọn.
   *
   * Hỏng thì im lặng: đã có giá trị dự phòng, và backend vẫn là nơi quyết định.
   */
  private loadLimits(): void {
    this.fileService.getLimits().subscribe({
      next: (response: ResponseBackend) => {
        const data = response.data as FileLimits | null;
        if (response.success && data) {
          this.limits = data;
        }
      },
      error: () => {
      }
    });
  }

  /** Danh sách đuôi tệp cho hộp chọn, dạng ".pdf,.docx". */
  get accept(): string {
    const list = this.limits?.allowedDocumentExtensions?.length
      ? this.limits.allowedDocumentExtensions
      : FALLBACK_EXT;
    return list.map(ext => '.' + ext.replace(/^\./, '').toLowerCase()).join(',');
  }

  onImport(): void {
    if (this.importing) {
      return;
    }
    this.picker?.nativeElement.click();
  }

  onPicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    // Xoá giá trị ngay: chọn LẠI đúng tệp vừa chọn thì input không phát change
    // nữa, và người dùng tưởng nút hỏng. Xoá cả khi lát nữa gửi đi — tệp đã
    // nằm trong biến file rồi.
    input.value = '';
    if (!file || !this.checkFile(file)) {
      return;
    }
    this.importFile(file);
  }

  /**
   * Chặn tại chỗ những gì chắc chắn hỏng, để không tốn một lượt chờ dài vô
   * ích. Nhưng chỉ chặn theo đuôi tệp khi đã BIẾT danh sách thật của backend:
   * chặn theo danh sách dự phòng là tự khoá mất những định dạng mà backend
   * nhận nhưng FE chưa kịp biết.
   */
  private checkFile(file: File): boolean {
    const max = this.limits?.maxFileSize ?? FALLBACK_MAX;
    if (file.size > max) {
      this.toast.error(this.translate.instant('cvList.importTooBig', {size: this.sizeText(max)}));
      return false;
    }

    const allowed = this.limits?.allowedDocumentExtensions ?? [];
    if (!allowed.length) {
      return true;
    }
    const ext = (file.name.split('.').pop() ?? '').toLowerCase();
    const list = allowed.map(value => value.replace(/^\./, '').toLowerCase());
    if (!list.includes(ext)) {
      this.toast.error(this.translate.instant('cvList.importWrongType', {types: list.join(', ')}));
      return false;
    }
    return true;
  }

  private importFile(file: File): void {
    this.importing = true;
    this.resumeService.importResume(file).subscribe({
      next: (response: ResponseBackend) => {
        this.importing = false;
        const detail = response.data as ResumeDetail | null;
        if (!response.success || !detail?.id) {
          this.toast.error(response.message || this.translate.instant('cvList.importFailed'));
          return;
        }
        this.toast.success(this.translate.instant('cvList.imported'));
        // CV tải lên không sửa được nên sang màn xem tệp gốc.
        this.router.navigate(['/cv/mine', detail.id]);
      },
      error: (error: HttpErrorResponse) => {
        this.importing = false;
        this.toast.error(this.importError(error));
      }
    });
  }

  /**
   * Thông điệp của backend đã bằng tiếng Việt và chỉ đúng chỗ sai, nên ưu tiên
   * dùng nguyên văn; chỉ viết lại những mã mà người dùng tự xử lý được.
   */
  private importError(error: HttpErrorResponse): string {
    const sent = error.error?.message ?? '';
    if (error.status === 0) {
      return this.translate.instant('common.networkError');
    }
    if (error.status === 503) {
      return this.translate.instant('cvList.importBusy');
    }
    return sent || this.translate.instant('cvList.importFailed');
  }

  private sizeText(bytes: number): string {
    return Math.round(bytes / (1024 * 1024)) + ' MB';
  }

  /**
   * Màn chi tiết chỉ cần đúng một bản. Dòng tóm tắt dựng từ chính bản đầy đủ
   * thay vì gọi thêm lệnh tìm — bản đầy đủ không mang mã mẫu, nên dòng "Mẫu"
   * tự ẩn đi thay vì hiện một ô trống.
   */
  private pickOne(id: number): void {
    const token = ++this.loadToken;
    this.loading = true;
    this.failed = false;
    this.selectedId = id;

    this.resumeService.getResume(id).subscribe({
      next: (response: ResponseBackend) => {
        if (token !== this.loadToken) {
          return;
        }
        this.loading = false;
        const detail = response.data as ResumeDetail;
        if (!response.success || !detail) {
          this.failed = true;
          this.toast.error(response.message);
          return;
        }
        this.items = [{
          id: detail.id,
          title: detail.title,
          primary: detail.primary,
          templateCode: '',
          resumeSource: detail.resumeSource,
          lastSavedAt: detail.lastSavedAt
        }];
        // CV tải lên hiển thị đúng tệp gốc, không dựng lại từ mẫu.
        if (detail.resumeSource === 'UPLOADED') {
          this.sourceFile = detail.sourceFile ?? null;
          return;
        }
        this.filled[id] = this.filledOf(detail);
        const html = this.sheetHtml(detail);
        if (html) {
          this.shots[id] = this.sanitizer.bypassSecurityTrustHtml(html);
          this.shotState[id] = 'ready';
        } else {
          // Màn chi tiết không có mã mẫu (bản đầy đủ không mang trường đó), nên
          // chỉ tra được theo revisionId.
          this.shotState[id] = 'loading';
          this.recoverShot(id, detail.version, '', token);
        }
        this.scheduleFit();
      },
      error: (error: HttpErrorResponse) => {
        if (token !== this.loadToken) {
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
      this.pickOne(this.selectedId);
    } else {
      this.load();
    }
  }

  /** Ô tìm và trang nằm trong đường dẫn: chia được, quay lại được. */
  private readFilters(): void {
    const query = this.route.snapshot.queryParamMap;
    this.keyword = query.get('q') ?? '';
    this.page = Math.max(0, Number(query.get('page') ?? 1) - 1);
    // Ngày hỏng trong đường dẫn thì bỏ, đừng gửi lên cho backend trả 400.
    this.dateFrom = dayStartIso(query.get('from') ?? '') ? query.get('from')! : '';
    this.dateTo = dayStartIso(query.get('to') ?? '') ? query.get('to')! : '';
    // Đường dẫn gõ tay có thể ngược chiều; backend trả 400 nếu from không trước to.
    this.orderDates();
    const tab = query.get('tab');
    this.tabChosen = tab === 'uploaded' || tab === 'built';
    this.tab = tab === 'uploaded' ? 'UPLOADED' : 'BUILDER';
  }

  private writeFilters(): void {
    const params: Params = {};
    if (this.searched) {
      params['q'] = this.searched;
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
    if (this.tabChosen || this.tab === 'UPLOADED') {
      params['tab'] = this.tab === 'UPLOADED' ? 'uploaded' : 'built';
    }
    this.backQuery = params;
    try {
      sessionStorage.setItem(LIST_QUERY_KEY, JSON.stringify(params));
    } catch {
      // Trình duyệt chặn lưu trữ thì đường về mất ô tìm, không hỏng gì thêm.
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

  /** Việc vừa làm khiến màn này không còn gì để xem nữa: về danh sách. */
  private backToList(): void {
    this.router.navigate(['/cv/mine'], {queryParams: this.backQuery});
  }

  load(): void {
    this.loading = true;
    this.failed = false;
    this.confirmId = 0;
    this.searched = this.keyword.trim();

    this.resumeService.searchResumes(0, FETCH_ALL_SIZE, this.searched, null,
      createdRange(this.dateFrom, this.dateTo)).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (!response.success) {
          this.fail(response.message);
          return;
        }
        const rows: ResumeSummary[] = response.data?.items ?? [];
        // Giữ mọi CV được đánh dấu chính, không chỉ cái đầu: backend lỗi mà trả
        // về hai cái thì vẫn phải hiện đủ, chứ không âm thầm mất một dòng.
        this.allItems = [...rows.filter(row => row.primary), ...rows.filter(row => !row.primary)];
        this.loadToken += 1;
        this.shots = {};
        this.shotState = {};
        this.filled = {};
        this.pickDefaultTab();
        this.showPage();
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.fail(error.error?.message ?? this.translate.instant('common.systemError'));
      }
    });
  }

  /**
   * Tải thất bại thì phải dọn danh sách cũ đi. Để lại thì màn hình vừa báo
   * "không tải được" vừa hiện nguyên danh sách cũ, và người dùng bấm xoá được
   * một CV trên dữ liệu mà ứng dụng vừa nói là không đọc nổi.
   */
  private fail(message: string): void {
    this.failed = true;
    this.allItems = [];
    this.items = [];
    this.shots = {};
    this.shotState = {};
    this.filled = {};
    this.selectedId = 0;
    this.confirmId = 0;
    this.loadToken += 1;
    this.toast.error(message);
  }

  private loadTemplates(): void {
    this.resumeService.searchTemplates(0, 50, '').subscribe({
      next: (response: ResponseBackend) => {
        for (const template of (response.data?.items ?? []) as ResumeTemplate[]) {
          this.templates[template.code] = template;
          this.byRevision[template.revisionId] = template;
        }
        this.templatesDone = true;
        this.flushWaiting();
      },
      error: () => {
        // Hỏng cũng phải báo xong, không thì những CV đang chờ đứng im mãi ở
        // trạng thái "đang tải".
        this.templatesDone = true;
        this.flushWaiting();
      }
    });
  }

  /**
   * CV này do người dùng tải tệp lên hay không.
   *
   * Chỉ trả true khi backend NÓI RÕ là UPLOADED. CV lưu từ trước khi backend
   * thêm trường này thì không có nó, và gắn nhãn "tải lên" cho chúng là nói sai.
   */
  isUploaded(item: ResumeSummary): boolean {
    return item.resumeSource === 'UPLOADED';
  }

  /** CV cũ chưa có trường nguồn gốc là CV dựng trên web, nên nằm ở thẻ BUILDER. */
  private tabOf(item: ResumeSummary): ResumeSource {
    return this.isUploaded(item) ? 'UPLOADED' : 'BUILDER';
  }

  tabCount(tab: ResumeSource): number {
    return this.allItems.filter(item => this.tabOf(item) === tab).length;
  }

  onTab(tab: ResumeSource): void {
    this.tabChosen = true;
    if (tab === this.tab) {
      return;
    }
    this.tab = tab;
    this.page = 0;
    this.showPage();
  }

  /** Thẻ đang mở trống mà thẻ kia có CV thì mở thẻ kia, đừng để người dùng tưởng mất CV. */
  private pickDefaultTab(): void {
    if (this.tabChosen || this.tabCount(this.tab)) {
      return;
    }
    const other: ResumeSource = this.tab === 'BUILDER' ? 'UPLOADED' : 'BUILDER';
    if (this.tabCount(other)) {
      this.tab = other;
      this.page = 0;
    }
  }

  /** Cắt thẻ và trang đang xem, rồi chỉ lấy chi tiết cho những hàng hiện ra. */
  private showPage(): void {
    const rows = this.allItems.filter(item => this.tabOf(item) === this.tab);
    this.totalItems = rows.length;
    this.totalPages = Math.ceil(rows.length / PAGE_SIZE);
    this.page = Math.min(this.page, Math.max(0, this.totalPages - 1));
    this.items = rows.slice(this.page * PAGE_SIZE, (this.page + 1) * PAGE_SIZE);
    this.writeFilters();
    this.loadDetails();
  }

  /**
   * Tên mẫu đọc theo ngôn ngữ đang hiển thị, tra lại mỗi vòng kiểm tra thay đổi
   * chứ không chốt một lần lúc tải: chốt một lần thì đổi ngôn ngữ xong mọi tên
   * mẫu vẫn là tiếng cũ.
   */
  templateName(code: string): string {
    const template = this.templates[code];
    if (!template) {
      return code;
    }
    return (this.translate.currentLang ?? '').startsWith('en')
      ? (template.nameEn || template.name)
      : template.name;
  }

  /**
   * Chi tiết từng CV lấy rời sau danh sách vì danh sách không trả nội dung. Bắn
   * song song và điền vào khi về, nên thanh chọn hiện ngay chứ không chờ đủ.
   *
   * CV tải lên không cần lệnh nào: hàng của nó chỉ là biểu tượng tệp. Hàng đã có
   * dữ liệu thì không hỏi lại, nên qua lại giữa các thẻ không tốn thêm request.
   */
  private loadDetails(): void {
    const token = this.loadToken;

    for (const item of this.items) {
      if (this.isUploaded(item) || this.shotState[item.id]) {
        continue;
      }
      this.shotState[item.id] = 'loading';
      this.resumeService.getResume(item.id).subscribe({
        next: (response: ResponseBackend) => {
          if (token !== this.loadToken) {
            return;
          }
          const detail = response.data as ResumeDetail;
          if (!response.success || !detail) {
            this.shotState[item.id] = 'none';
            return;
          }
          this.filled[item.id] = this.filledOf(detail);
          // Dòng dự kiện vừa có chữ nên có thể xuống dòng, phần đầu khung cao lên.
          this.scheduleFit();
          const html = this.sheetHtml(detail);
          if (html) {
            this.shots[item.id] = this.sanitizer.bypassSecurityTrustHtml(html);
            this.shotState[item.id] = 'ready';
            return;
          }
          // Hết cả hai nguồn thì đi lấy lại HTML mẫu, đừng bỏ cuộc: màn sửa CV
          // vẫn dựng được đúng bản này, nên danh sách bỏ trống là nó tự nói
          // sai về chính dữ liệu đang có.
          this.recoverShot(item.id, detail.version, item.templateCode, token);
        },
        error: () => {
          if (token === this.loadToken) {
            this.shotState[item.id] = 'none';
          }
        }
      });
    }
  }

  /**
   * Dựng lại bản xem trước cho một CV không mang theo HTML nào.
   *
   * Vì sao có chuyện đó: backend chỉ trả templateHtml ở BẢN ĐẦU TIÊN của một
   * CV, còn bản do mỗi lần lưu sinh ra thì trường ấy rỗng; mà version.html chỉ
   * có nếu lần lưu đó thực sự ghi HTML. Hết hai nguồn là danh sách trắng trơn
   * trong khi màn sửa vẫn mở ra bình thường, vì màn sửa có đúng chuỗi gỡ này.
   *
   * Tra mẫu theo MÃ trước, theo revisionId sau. Mã lấy từ dòng danh sách nên
   * luôn trỏ tới mẫu hiện hành; còn revisionId thì có thể trỏ vào một bản đã
   * bị thay, và danh mục chỉ giữ bản mới nhất của mỗi mẫu. Bản xem trước lấy
   * theo bản mới cũng hơn hẳn một ô trống — các dấu data-field vẫn như cũ.
   */
  private recoverShot(id: number, version: ResumeVersion | undefined,
                      code: string, token: number): void {
    if (!version) {
      this.shotState[id] = 'none';
      return;
    }
    if (!this.templatesDone) {
      this.waiting.push({id: id, version: version, code: code, token: token});
      return;
    }

    const template = (code ? this.templates[code] : undefined)
      ?? this.byRevision[version.templateRevisionId];
    if (!template) {
      this.shotState[id] = 'none';
      return;
    }

    const cached = this.htmlByTemplate[template.id];
    if (cached) {
      this.paintShot(id, version, cached, token);
      return;
    }

    this.resumeService.getTemplate(template.id).subscribe({
      next: (response: ResponseBackend) => {
        if (token !== this.loadToken) {
          return;
        }
        const html = (response.data as ResumeTemplate | undefined)?.templateHtml ?? '';
        if (!html) {
          this.shotState[id] = 'none';
          return;
        }
        this.htmlByTemplate[template.id] = html;
        this.paintShot(id, version, html, token);
      },
      error: () => {
        if (token === this.loadToken) {
          this.shotState[id] = 'none';
        }
      }
    });
  }

  private paintShot(id: number, version: ResumeVersion, templateHtml: string, token: number): void {
    if (token !== this.loadToken) {
      return;
    }
    const html = renderResume(templateHtml, toResumeContent(version));
    this.shots[id] = this.sanitizer.bypassSecurityTrustHtml(html);
    this.shotState[id] = 'ready';
    this.scheduleFit();
  }

  /** Danh mục mẫu vừa về: xử nốt những CV đã xếp hàng chờ nó. */
  private flushWaiting(): void {
    const queue = this.waiting;
    this.waiting = [];
    for (const row of queue) {
      if (row.token === this.loadToken) {
        this.recoverShot(row.id, row.version, row.code, row.token);
      }
    }
  }

  /**
   * Đếm số mục đã có nội dung trên tổng số mục mà mẫu này cho phép. Đây là dự
   * kiện duy nhất nói được "bản nào khai đầy hơn bản nào", thứ mà tên mẫu và
   * mốc thời gian không nói ra.
   */
  private filledOf(detail: ResumeDetail): string {
    const version = detail?.version;
    const sections = version?.sectionDefinitions ?? [];
    if (!sections.length) {
      return '';
    }
    const content = toResumeContent(version);
    const done = sections.filter(section => hasSection(content, section.code)).length;
    return done + '/' + sections.length;
  }

  /**
   * HTML để vẽ tờ CV. CV đã lưu thì backend giữ sẵn bản đã dựng; CV mới tạo thì
   * chưa có, phải tự dựng từ khung mẫu cộng nội dung.
   *
   * bypassSecurityTrust là bắt buộc: bộ lọc của Angular cắt mất thẻ <style>
   * trong mẫu, mà toàn bộ bố cục tờ CV nằm ở đó. Bù lại iframe để sandbox rỗng
   * nên nội dung chạy ở origin riêng và không có quyền chạy script.
   */
  private sheetHtml(detail: ResumeDetail): string {
    const version = detail?.version;
    if (!version) {
      return '';
    }
    if (version.html?.trim()) {
      return version.html;
    }
    return version.templateHtml
      ? renderResume(version.templateHtml, toResumeContent(version))
      : '';
  }

  get selected(): ResumeSummary | null {
    return this.items.find(item => item.id === this.selectedId) ?? null;
  }

  get confirmTarget(): ResumeSummary | null {
    return this.items.find(item => item.id === this.confirmId) ?? null;
  }

  onSearch(): void {
    this.page = 0;
    this.load();
  }

  /** Có lọc gì không: trống mà đang lọc thì là "không khớp", chứ không phải "chưa có CV". */
  get hasFilter(): boolean {
    return !!this.searched || !!this.dateFrom || !!this.dateTo;
  }

  /**
   * Đổi một đầu của khoảng ngày. Chọn ngược (từ sau đến) thì đổi chỗ hai đầu
   * thay vì gửi một khoảng mà backend trả 400.
   */
  onDates(): void {
    this.orderDates();
    this.onSearch();
  }

  private orderDates(): void {
    if (this.dateFrom && this.dateTo && this.dateFrom > this.dateTo) {
      [this.dateFrom, this.dateTo] = [this.dateTo, this.dateFrom];
    }
  }

  clearFilters(): void {
    this.keyword = '';
    this.dateFrom = '';
    this.dateTo = '';
    this.onSearch();
  }

  goPage(page: number): void {
    if (page < 0 || page >= this.totalPages || page === this.page) {
      return;
    }
    this.page = page;
    this.showPage();
  }

  onEdit(item: ResumeSummary): void {
    if (this.isUploaded(item)) {
      return;
    }
    this.router.navigate(['/cv/edit', item.id]);
  }

  goTemplates(): void {
    this.router.navigate(['/cv/templates']);
  }

  onSetPrimary(item: ResumeSummary): void {
    if (item.primary || this.busyId) {
      return;
    }
    this.busyId = item.id;
    this.resumeService.setPrimary(item.id).subscribe({
      next: (response: ResponseBackend) => {
        this.busyId = 0;
        if (!response.success) {
          this.toast.error(response.message);
          return;
        }
        // Chỉ một CV được là CV chính nên phải bỏ dấu ở những CV còn lại, không
        // thì danh sách hiện hai nhãn "CV chính" cho tới lần tải lại.
        for (const other of this.items) {
          other.primary = other.id === item.id;
        }
        // Màn chi tiết không có allItems; ở danh sách thì CV chính phải nhảy lên đầu thẻ.
        if (!this.isDetail) {
          for (const other of this.allItems) {
            other.primary = other.id === item.id;
          }
          this.allItems = [...this.allItems.filter(row => row.primary), ...this.allItems.filter(row => !row.primary)];
          this.showPage();
        }
        this.toast.success(response.message);
      },
      error: (error: HttpErrorResponse) => {
        this.busyId = 0;
        this.toast.error(error.error?.message ?? this.translate.instant('common.systemError'));
      }
    });
  }

  onDuplicate(item: ResumeSummary): void {
    if (this.busyId) {
      return;
    }
    this.busyId = item.id;
    const title = this.translate.instant('cvList.copyTitle', {title: item.title});

    this.resumeService.duplicateResume(item.id, title).subscribe({
      next: (response: ResponseBackend) => {
        this.busyId = 0;
        if (!response.success) {
          this.toast.error(response.message);
          return;
        }
        this.toast.success(response.message);
        // Bản sao là một CV khác: về danh sách để thấy nó nằm cạnh bản gốc.
        if (this.isDetail) {
          this.backToList();
          return;
        }
        this.page = 0;
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.busyId = 0;
        this.toast.error(error.error?.message ?? this.translate.instant('common.systemError'));
      }
    });
  }

  // Xoá là việc không lấy lại được nên phải hỏi lại; hỏi bằng một dải ngay trong
  // khung chi tiết thay vì confirm() của trình duyệt, để không rơi ra khỏi
  // giao diện ứng dụng.
  askDelete(item: ResumeSummary): void {
    this.confirmId = item.id;
    this.scheduleFit();
  }

  cancelDelete(): void {
    this.confirmId = 0;
    this.scheduleFit();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.confirmId = 0;
    this.scheduleFit();
  }

  onDelete(item: ResumeSummary): void {
    if (this.busyId) {
      return;
    }
    this.busyId = item.id;
    this.resumeService.deleteResume(item.id).subscribe({
      next: (response: ResponseBackend) => {
        this.busyId = 0;
        this.confirmId = 0;
        if (!response.success) {
          this.toast.error(response.message);
          return;
        }
        this.toast.success(response.message);
        // Thứ đang xem vừa biến mất, màn này không còn gì để hiện.
        if (this.isDetail) {
          this.backToList();
          return;
        }
        // Xoá dòng cuối của trang cuối thì trang đó không còn gì, lùi lại một trang.
        if (this.items.length === 1 && this.page > 0) {
          this.page -= 1;
        }
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.busyId = 0;
        this.toast.error(error.error?.message ?? this.translate.instant('common.systemError'));
      }
    });
  }

  /** Mốc lưu gần nhất, dạng ngắn theo ngôn ngữ đang hiển thị. */
  savedAt(value: string): string {
    if (!value) {
      return '';
    }
    const time = new Date(value);
    if (Number.isNaN(time.getTime())) {
      return '';
    }
    const locale = (this.translate.currentLang ?? '').startsWith('en') ? 'en-GB' : 'vi-VN';
    return time.toLocaleString(locale, {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }
}

/** Mục này đã có nội dung chưa. Mã mục của backend ứng với từng phần dữ liệu. */
function hasSection(content: ResumeContent, code: string): boolean {
  switch (code) {
    case 'PERSONAL':
      return !!content.profile.fullName.trim();
    case 'SUMMARY':
      return !!content.profile.summary.trim();
    case 'EXPERIENCE':
      return content.experiences.some(isFilled);
    case 'EDUCATION':
      return content.educations.some(isFilled);
    case 'SKILL':
      return content.skills.some(isFilled);
    case 'PROJECT':
      return content.projects.some(isFilled);
    case 'CERTIFICATE':
      return content.certificates.some(isFilled);
    case 'LANGUAGE':
      return content.languages.some(isFilled);
    default:
      // Mục tuỳ biến (ACTIVITY, AWARD, INTEREST, REFERENCE...) nằm trong sectionItems.
      return content.sectionItems.some(group => group.sectionCode === code && group.items.some(isFilled));
  }
}
