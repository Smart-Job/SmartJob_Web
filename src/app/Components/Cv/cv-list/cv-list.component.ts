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
  ResumeSummary,
  ResumeTemplate,
  toResumeContent
} from '../../../Models/resume';
import {renderResume} from '../../../Services/resumeRenderer';
import {ResumeService} from '../../../Services/resumeService';
import {isFilled} from '../../../Services/resumeValidator';
import {ToastService} from '../../../Services/toastService';
import {MenuComponent} from '../../Share/menu/menu.component';

const PAGE_SIZE = 12;
/** Nhớ ô tìm và trang của danh sách, để đường về từ màn chi tiết trả đúng chỗ. */
const LIST_QUERY_KEY = 'cvList.filters';

/** Khổ A4 ở 96dpi, đúng kích thước mà mẫu CV được dựng theo. */
const PAGE_W = 794;
const PAGE_H = 1123;
/** Khoảng thở dưới tờ CV, để nó không dán vào đáy khung nhìn. */
const BOTTOM_GAP = 24;
/** Dưới ngưỡng này thì tờ CV bé quá, thà cho cuộn. */
const MIN_SCALE = .26;

type ShotState = 'loading' | 'ready' | 'none';

@Component({
  selector: 'app-cv-list',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, RouterLink, MenuComponent],
  templateUrl: './cv-list.component.html',
  styleUrl: './cv-list.component.scss'
})
export class CvListComponent implements OnInit {

  /** CV chính đứng đầu, phần còn lại giữ thứ tự backend trả về. */
  items: ResumeSummary[] = [];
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

  page: number = 0;
  totalPages: number = 0;
  totalItems: number = 0;

  confirmId: number = 0;
  busyId: number = 0;

  private templates: {[code: string]: ResumeTemplate} = {};

  /**
   * Đánh số lần tải. Bấm trang hoặc tìm kiếm liên tục thì các lệnh lấy chi tiết
   * của lần trước vẫn đang bay; thiếu dấu này là dữ liệu trang cũ rơi vào trang mới.
   */
  private loadToken: number = 0;

  constructor(private http: HttpClient,
              private route: ActivatedRoute,
              private router: Router,
              private sanitizer: DomSanitizer,
              private toast: ToastService,
              private translate: TranslateService) {
  }

  resumeService: ResumeService = new ResumeService(this.http);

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
      this.pickOne(id);
      return;
    }

    this.loadTemplates();
    this.readFilters();
    this.load();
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
          lastSavedAt: detail.lastSavedAt
        }];
        this.filled[id] = this.filledOf(detail);
        const html = this.sheetHtml(detail);
        if (html) {
          this.shots[id] = this.sanitizer.bypassSecurityTrustHtml(html);
          this.shotState[id] = 'ready';
        } else {
          this.shotState[id] = 'none';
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
  }

  private writeFilters(): void {
    const params: Params = {};
    if (this.searched) {
      params['q'] = this.searched;
    }
    if (this.page) {
      params['page'] = this.page + 1;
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
    this.writeFilters();

    this.resumeService.searchResumes(this.page, PAGE_SIZE, this.searched).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (!response.success) {
          this.fail(response.message);
          return;
        }
        const rows: ResumeSummary[] = response.data?.items ?? [];
        // Giữ mọi CV được đánh dấu chính, không chỉ cái đầu: backend lỗi mà trả
        // về hai cái thì vẫn phải hiện đủ, chứ không âm thầm mất một dòng.
        this.items = [...rows.filter(row => row.primary), ...rows.filter(row => !row.primary)];
        this.totalPages = response.data?.totalPages ?? 0;
        this.totalItems = response.data?.totalItems ?? 0;
        this.loadDetails();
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
        }
      },
      error: () => {
      }
    });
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
   */
  private loadDetails(): void {
    const token = ++this.loadToken;
    this.shots = {};
    this.shotState = {};
    this.filled = {};

    for (const item of this.items) {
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
          } else {
            this.shotState[item.id] = 'none';
          }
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

  goPage(page: number): void {
    if (page < 0 || page >= this.totalPages || page === this.page) {
      return;
    }
    this.page = page;
    this.load();
  }

  onEdit(item: ResumeSummary): void {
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
        this.items = [...this.items.filter(row => row.primary), ...this.items.filter(row => !row.primary)];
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
