// Tìm việc: một màn danh sách, một màn chi tiết.
//
// /jobs là danh sách, /jobs/7 là toàn văn một tin. Không chia đôi màn nữa: một
// tin tuyển dụng là mấy nghìn chữ mô tả, yêu cầu và quyền lợi — đọc nó trong
// nửa màn là cuộn gấp đôi quãng đường cho cùng một lượng chữ.
//
// Bộ lọc của danh sách nằm trong chính đường dẫn, nên bấm quay lại trình duyệt
// hay bấm đường về trên màn chi tiết đều trả đúng danh sách người ta rời đi.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Params, Router, RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {ApplyEligibility, SubmitApplication} from '../../../Models/application';
import {Province, Ward} from '../../../Models/address';
import {HomeCategory} from '../../../Models/home';
import {Job, JobFilter, JobSalaryMode, JobSort} from '../../../Models/job';
import {Lookup, LookupType} from '../../../Models/lookup';
import {ResponseBackend} from '../../../Models/response';
import {ResumeSummary} from '../../../Models/resume';
import {AddressService} from '../../../Services/addressService';
import {HomeService} from '../../../Services/homeService';
import {JobService} from '../../../Services/jobService';
import {JobText} from '../../../Services/jobText';
import {LookupService} from '../../../Services/lookupService';
import {TokenService} from '../../../Services/tokenService';
import {ToastService} from '../../../Services/toastService';
import {MenuComponent} from '../../Share/menu/menu.component';
import {ComboboxComponent, ComboOption} from '../../Share/combobox/combobox.component';

const PAGE_SIZE = 20;
/** Nhớ bộ lọc của danh sách, để đường về từ màn chi tiết trả đúng chỗ đã rời. */
const LIST_QUERY_KEY = 'jobs.filters';
const MS_PER_DAY = 86400000;

/** Backend kẹp trong 1–12; 6 là mặc định của API. */
const SIMILAR_LIMIT = 6;

/** Các mốc "đăng trong vòng" chào ra. Backend kẹp trần ở 365 ngày. */
const POSTED_WITHIN = [1, 3, 7, 14, 30];
const SORTS: JobSort[] = ['NEWEST', 'EXPIRING_SOON'];
const SALARY_MODES: JobSalaryMode[] = ['RANGE', 'FIXED', 'NEGOTIABLE'];
/** Tiền tệ chào ra. Tin không ghi tiền tệ thì JobText coi là VND. */
const CURRENCIES = ['VND', 'USD'];

/** Đọc một số nguyên không âm từ đường dẫn hay ô nhập; sai thì null. */
function wholeOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 ? number : null;
}

/** Danh sách mã "a,b,c" trong đường dẫn. */
function codeList(value: string | null): string[] {
  return (value ?? '').split(',').map(code => code.trim()).filter(code => !!code);
}

@Component({
  selector: 'app-job-search',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, RouterLink, MenuComponent, ComboboxComponent],
  templateUrl: './job-search.component.html',
  styleUrl: './job-search.component.scss'
})
export class JobSearchComponent implements OnInit {

  jobs: Job[] = [];
  selected: Job | null = null;
  selectedId: number = 0;

  /**
   * Việc làm tương tự với tin đang xem. Rỗng thì KHÔNG dựng khối — một khối
   * gợi ý trống còn tệ hơn là không có khối nào.
   */
  similar: Job[] = [];

  loading: boolean = true;
  failed: boolean = false;

  keyword: string = '';
  positionCode: string = '';
  levelCode: string = '';
  workType: string = '';
  jobType: string = '';
  /** Mã nhóm ngành: rộng hơn vị trí một bậc, gom nhiều vị trí vào một lựa chọn. */
  categoryCode: string = '';
  /** Mã tỉnh dưới dạng chữ để gắn vào ô chọn; gửi lên backend thì đổi sang số. */
  provinceCode: string = '';
  /** Mã kỹ năng — không có ô chọn riêng, chỉ đến từ từ khoá nóng ở trang chủ. */
  skillCode: string = '';
  /** Từ khoá của lần tìm gần nhất, không phải chữ đang gõ trong ô. */
  searched: string = '';

  // ---------- Bộ lọc khác ----------
  // Nằm trong một vùng gập lại, vì dải tìm kiếm đã có sáu ô chọn: bày hết ra là
  // người ta phải đọc mười mấy ô trước khi thấy tin đầu tiên.

  /** Phường/xã dưới dạng chữ như provinceCode; chỉ hiện khi đã chọn tỉnh. */
  wardCode: string = '';
  /** Chọn nhiều, khớp một là được. */
  skillCodes: string[] = [];
  benefitCodes: string[] = [];
  /** Ô số để trống thì ngModel cho null. */
  salaryMin: number | null = null;
  salaryMax: number | null = null;
  currency: string = '';
  salaryMode: '' | JobSalaryMode = '';
  includeNegotiable: boolean = false;
  experienceYears: number | null = null;
  /** Số ngày dưới dạng chữ để gắn vào ô chọn; '' là không giới hạn. */
  postedWithinDays: string = '';
  featuredOnly: boolean = false;
  /** '' là thứ tự mặc định của backend: tin của gói cao trước, rồi mới nhất. */
  sort: '' | JobSort = '';
  /** Vùng bộ lọc khác đang mở hay gập. */
  moreOpen: boolean = false;
  /** Thân lệnh tìm đang bay, để không gửi trùng. */
  private inFlight: string = '';

  readonly postedWithin: number[] = POSTED_WITHIN;
  readonly sorts: JobSort[] = SORTS;
  readonly salaryModes: JobSalaryMode[] = SALARY_MODES;
  readonly currencies: string[] = CURRENCIES;

  wards: Ward[] = [];
  skills: Lookup[] = [];
  benefits: Lookup[] = [];
  positions: Lookup[] = [];
  levels: Lookup[] = [];
  categories: HomeCategory[] = [];
  provinces: Province[] = [];
  /** Hai danh mục này hiện còn rỗng ở backend nên bộ lọc tương ứng tự ẩn. */
  workTypes: Lookup[] = [];
  jobTypes: Lookup[] = [];

  page: number = 0;
  totalPages: number = 0;
  totalJobs: number = 0;

  /** Đường dẫn có mã tin thì đây là màn chi tiết, không thì là màn danh sách. */
  isDetail: boolean = false;
  /** Bộ lọc của danh sách vừa rời, gắn vào đường về trên màn chi tiết. */
  backQuery: Params = {};

  // ---------- Ứng tuyển ----------

  /** Kết quả kiểm tra điều kiện nộp của tin đang xem, null khi chưa biết. */
  eligibility: ApplyEligibility | null = null;
  /** Tin mà kết quả trên thuộc về, để câu trả lời chậm không rơi sang tin khác. */
  private eligibleFor: number = 0;

  formOpen: boolean = false;
  applying: boolean = false;
  /** Id đơn vừa nộp xong trong phiên này, để đổi nút thành lời xác nhận. */
  justApplied: number = 0;

  applyResumeId: number = 0;
  applyName: string = '';
  applyEmail: string = '';
  applyPhone: string = '';
  applyLetter: string = '';

  tokenService: TokenService = new TokenService();

  constructor(private http: HttpClient,
              private route: ActivatedRoute,
              private router: Router,
              private toast: ToastService,
              private translate: TranslateService) {
  }

  jobService: JobService = new JobService(this.http);
  lookupService: LookupService = new LookupService(this.http);
  homeService: HomeService = new HomeService(this.http);
  addressService: AddressService = new AddressService(this.http);
  /** Đổi tin tuyển dụng thành chữ; dùng thẳng trong khuôn mẫu. */
  text: JobText = new JobText(this.translate);

  ngOnInit() {
    this.loadLookups();

    // /jobs và /jobs/:id là hai route khác nhau nên Angular dựng lại thành
    // phần mỗi lần qua lại giữa chúng; ảnh chụp đủ để biết đang ở màn nào.
    const id = Number(this.route.snapshot.paramMap.get('id') ?? 0);
    if (id) {
      this.isDetail = true;
      this.backQuery = this.recallFilters();

      // NHƯNG /jobs/1 sang /jobs/2 là CÙNG một route: Angular dùng lại đúng
      // thành phần này và ngOnInit không chạy lần nữa. Đọc ảnh chụp một lần
      // thì tin thứ hai trở đi đổi đường dẫn mà màn hình đứng yên. Phải nghe
      // trên dòng tham số. Dòng này phát ngay giá trị hiện tại nên nó cũng là
      // lần nạp đầu tiên luôn.
      this.route.paramMap.subscribe(params => {
        const next = Number(params.get('id') ?? 0);
        if (!next || next === this.selectedId) {
          return;
        }
        const first = this.selectedId === 0;
        this.pick(next);
        // Đang đọc dở tin cũ mà bấm sang tin khác thì phải về đầu trang, không
        // thì tin mới mở ra ở giữa chừng.
        if (!first) {
          window.scrollTo({top: 0, behavior: 'smooth'});
        }
      });
      return;
    }

    this.readFilters();
    this.search();

    // Từ khoá cũng đến từ ô tìm ở thanh đầu trang và ô tìm lớn trên trang chủ.
    // Hai chỗ đó điều hướng sang đây kèm ?keyword=, nên phải nghe tiếp trên
    // dòng tham số: gõ lại ở thanh đầu trang khi đang đứng ở màn này cũng tìm
    // lại. search() đặt searched đồng bộ nên lần tự ghi của mình thấy trùng và
    // không tìm lại lần nữa.
    this.route.queryParamMap.subscribe(query => {
      const keyword = (query.get('keyword') ?? '').trim();
      if (keyword === this.searched) {
        return;
      }
      this.keyword = keyword;
      this.page = 0;
      this.search();
    });
  }

  /** Bộ lọc nằm trong đường dẫn: chia được cho người khác, quay lại được. */
  private readFilters(): void {
    const query = this.route.snapshot.queryParamMap;
    this.keyword = (query.get('keyword') ?? '').trim();
    this.positionCode = query.get('pos') ?? '';
    this.levelCode = query.get('lvl') ?? '';
    this.workType = query.get('wt') ?? '';
    this.jobType = query.get('jt') ?? '';
    this.categoryCode = query.get('cat') ?? '';
    this.provinceCode = query.get('prov') ?? '';
    this.skillCode = query.get('skill') ?? '';
    this.wardCode = this.provinceCode ? (query.get('ward') ?? '') : '';
    this.skillCodes = codeList(query.get('skills'));
    this.benefitCodes = codeList(query.get('benefits'));
    this.salaryMin = wholeOrNull(query.get('smin'));
    this.salaryMax = wholeOrNull(query.get('smax'));
    this.currency = CURRENCIES.includes(query.get('cur') ?? '') ? query.get('cur')! : '';
    const mode = query.get('smode') as JobSalaryMode;
    this.salaryMode = SALARY_MODES.includes(mode) ? mode : '';
    this.includeNegotiable = query.get('neg') === '1';
    this.experienceYears = wholeOrNull(query.get('exp'));
    const days = wholeOrNull(query.get('days'));
    this.postedWithinDays = days && POSTED_WITHIN.includes(days) ? String(days) : '';
    this.featuredOnly = query.get('hot') === '1';
    const sort = query.get('sort') as JobSort;
    this.sort = SORTS.includes(sort) ? sort : '';
    this.page = Math.max(0, Number(query.get('page') ?? 1) - 1);
    // Mở sẵn vùng bộ lọc khác khi đường dẫn mang theo một bộ lọc trong đó,
    // không thì người nhận đường dẫn thấy kết quả bị lọc mà không thấy vì sao.
    this.moreOpen = this.moreCount > 0;
    if (this.provinceCode) {
      this.loadWards();
    }
  }

  private recallFilters(): Params {
    try {
      return JSON.parse(sessionStorage.getItem(LIST_QUERY_KEY) ?? '{}') as Params;
    } catch {
      return {};
    }
  }

  private loadLookups(): void {
    const into = (type: LookupType, assign: (rows: Lookup[]) => void) => {
      this.lookupService.getLookup(type).subscribe({
        next: (response: ResponseBackend) => assign((response.data ?? []) as Lookup[]),
        error: () => assign([])
      });
    };
    into('POST_JOB_POSITION', rows => this.positions = rows);
    into('POST_EXPERIENCE_LEVEL', rows => this.levels = rows);
    into('POST_WORK_TYPE', rows => this.workTypes = rows);
    into('POST_JOB_TYPE', rows => this.jobTypes = rows);
    into('POST_SKILL', rows => this.skills = rows);
    into('POST_BENEFIT', rows => this.benefits = rows);

    // Nhóm ngành và tỉnh thành không nằm ở lookups: hai lệnh riêng, đều công
    // khai. Hỏng thì ô chọn tương ứng tự ẩn chứ không chặn việc tìm kiếm.
    this.homeService.getCategories().subscribe({
      next: (response: ResponseBackend) => this.categories = (response.data ?? []) as HomeCategory[],
      error: () => this.categories = []
    });
    this.addressService.getProvinces().subscribe({
      next: (response: ResponseBackend) => this.provinces = (response.data ?? []) as Province[],
      error: () => this.provinces = []
    });
  }

  /**
   * Phường/xã của tỉnh đang chọn. Hỏng thì ô phường tự ẩn — lọc theo tỉnh vẫn
   * chạy bình thường. Câu trả lời của tỉnh cũ về muộn thì bỏ.
   */
  private loadWards(): void {
    const province = this.provinceCode;
    this.wards = [];
    if (!province) {
      return;
    }
    this.addressService.getWards(Number(province)).subscribe({
      next: (response: ResponseBackend) => {
        if (province === this.provinceCode) {
          this.wards = (response.data ?? []) as Ward[];
        }
      },
      error: () => this.wards = []
    });
  }

  /** Đổi tỉnh thì phường cũ không còn thuộc tỉnh mới: bỏ nó, rồi nạp danh sách mới. */
  onProvince(): void {
    this.wardCode = '';
    this.loadWards();
    this.onSearch();
  }

  // ---------- Lựa chọn cho các ô chọn ----------
  // Getter chứ không phải mảng dựng sẵn: nhãn dịch theo ngôn ngữ đang dùng nên
  // đổi ngôn ngữ là đổi theo. Combobox so nội dung, mảng mới mà giống cũ thì bỏ qua.
  // Giá trị là CHỮ như ô select gốc cũ trả về (mã tỉnh, số ngày đều là chuỗi).

  private codeOptions(allKey: string, rows: { code: string | number; name: string }[]): ComboOption[] {
    return [{value: '', label: this.translate.instant(allKey)},
      ...rows.map(row => ({value: String(row.code), label: row.name}))];
  }

  get categoryOptions(): ComboOption[] {
    return this.codeOptions('jobs.allCategories', this.categories);
  }

  get provinceOptions(): ComboOption[] {
    return this.codeOptions('jobs.allProvinces', this.provinces);
  }

  get wardOptions(): ComboOption[] {
    return this.codeOptions('jobs.allWards', this.wards);
  }

  get positionOptions(): ComboOption[] {
    return this.codeOptions('jobs.allPositions', this.positions);
  }

  get levelOptions(): ComboOption[] {
    return this.codeOptions('jobs.allLevels', this.levels);
  }

  get workTypeOptions(): ComboOption[] {
    return this.codeOptions('jobs.allWorkTypes', this.workTypes);
  }

  get jobTypeOptions(): ComboOption[] {
    return this.codeOptions('jobs.allJobTypes', this.jobTypes);
  }

  get sortOptions(): ComboOption[] {
    return [{value: '', label: this.translate.instant('jobs.sortBy.DEFAULT')},
      ...this.sorts.map(row => ({value: row, label: this.translate.instant('jobs.sortBy.' + row)}))];
  }

  get postedWithinOptions(): ComboOption[] {
    return [{value: '', label: this.translate.instant('jobs.anyTime')},
      ...this.postedWithin.map(days => ({value: String(days), label: this.translate.instant('jobs.withinDays', {days})}))];
  }

  get currencyOptions(): ComboOption[] {
    return [{value: '', label: this.translate.instant('jobs.anyCurrency')},
      ...this.currencies.map(row => ({value: row, label: row}))];
  }

  get salaryModeOptions(): ComboOption[] {
    return [{value: '', label: this.translate.instant('jobs.anySalaryMode')},
      ...this.salaryModes.map(row => ({value: row, label: this.translate.instant('jobs.salaryModes.' + row)}))];
  }

  /** CV để nộp: giá trị là id dạng SỐ, như [ngValue] của ô chọn cũ. */
  get resumeOptions(): ComboOption[] {
    const primary = this.translate.instant('cvList.primary');
    return this.myResumes.map(cv => ({value: cv.id, label: cv.title + (cv.primary ? ' · ' + primary : '')}));
  }

  /** Đã nhập khoảng lương hay tiền tệ chưa — khi đó mới hỏi có giữ tin thoả thuận không. */
  get salaryGiven(): boolean {
    return this.salaryMin !== null || this.salaryMax !== null || !!this.currency;
  }

  /** Thân lệnh posts/search. Tách riêng để bài kiểm đọc được đúng thứ sẽ gửi đi. */
  buildFilter(): JobFilter {
    // Người ta hay gõ ngược "từ 30 đến 10": đổi chỗ cho họ, vì khoảng ngược thì
    // backend trả về không tin nào mà không nói vì sao.
    let low = wholeOrNull(this.salaryMin);
    let high = wholeOrNull(this.salaryMax);
    if (low !== null && high !== null && low > high) {
      [low, high] = [high, low];
    }
    // includeNegotiable chỉ có nghĩa khi có khoảng lương hay tiền tệ: thiếu
    // chúng thì backend vốn đã không loại tin thoả thuận nào.
    const byAmount = low !== null || high !== null || !!this.currency;
    // Cờ bật/tắt chỉ gửi khi bật: gửi false không phải "bỏ lọc".
    return {
      page: this.page,
      size: PAGE_SIZE,
      keyword: this.searched,
      jobPositionCode: this.positionCode || null,
      experienceLevelCode: this.levelCode || null,
      workType: this.workType || null,
      jobType: this.jobType || null,
      categoryCode: this.categoryCode || null,
      provinceCode: this.provinceCode ? Number(this.provinceCode) : null,
      skillCode: this.skillCode || null,
      wardCode: this.provinceCode && this.wardCode ? Number(this.wardCode) : null,
      skillCodes: this.skillCodes,
      benefitCodes: this.benefitCodes,
      salaryMin: low,
      salaryMax: high,
      currency: this.currency || null,
      salaryMode: this.salaryMode || null,
      includeNegotiable: byAmount && this.includeNegotiable ? true : null,
      experienceYears: wholeOrNull(this.experienceYears),
      postedWithinDays: this.postedWithinDays ? Number(this.postedWithinDays) : null,
      featuredOnly: this.featuredOnly ? true : null,
      sort: this.sort || null
    };
  }

  search(): void {
    this.searched = this.keyword.trim();
    const filter = this.buildFilter();
    // Gõ số lương rồi bấm Enter là trình duyệt phát cả "change" của ô lẫn
    // "submit" của form: hai lần tìm y hệt nhau. Lệnh giống hệt lệnh đang bay
    // thì không gửi lại.
    const query = JSON.stringify(filter);
    if (this.loading && query === this.inFlight) {
      return;
    }
    this.inFlight = query;
    this.loading = true;
    this.failed = false;
    this.writeFilters();


    this.jobService.searchJobs(filter).subscribe({
      next: (response: ResponseBackend) => {
        // Bấm liền mấy viên kỹ năng là mấy lệnh bay cùng lúc; chỉ câu trả lời
        // của lệnh cuối cùng được vẽ ra.
        if (query !== this.inFlight) {
          return;
        }
        this.loading = false;
        if (!response.success) {
          this.fail(response.message);
          return;
        }
        // Phần data ở đây là Page thô của Spring, không phải envelope items của
        // các API khác trong dự án.
        const page = response.data ?? {};
        this.jobs = this.featuredFirst(page.content ?? []);
        this.totalPages = page.totalPages ?? 0;
        this.totalJobs = page.totalElements ?? 0;
      },
      error: (error: HttpErrorResponse) => {
        if (query !== this.inFlight) {
          return;
        }
        this.loading = false;
        this.fail(error.error?.message ?? this.translate.instant('common.systemError'));
      }
    });
  }

  /**
   * Đưa tin nổi bật lên đầu TRANG ĐANG XEM.
   *
   * Backend đã xếp sẵn theo `listingPriority` nên bình thường đây là phép
   * đồng nhất. Giữ lại làm chốt: nếu thứ tự của API đổi, trang vẫn đọc đúng
   * thay vì rải tin nổi bật lẫn vào giữa.
   *
   * Giới hạn, và phải nói thẳng: nó chỉ xếp trong MỘT trang. Backend ngừng
   * xếp thì tin nổi bật nằm rải ở các trang sau, và không có cú sắp xếp phía
   * trình duyệt nào kéo chúng về được.
   */
  private featuredFirst(list: Job[]): Job[] {
    // Ổn định: chỉ nhấc nhóm nổi bật lên, thứ tự trong từng nhóm giữ nguyên
    // như API trả về (mới nhất trước).
    const hot = list.filter(job => this.text.isFeatured(job));
    return hot.length ? [...hot, ...list.filter(job => !this.text.isFeatured(job))] : list;
  }

  private fail(message: string): void {
    this.failed = true;
    this.jobs = [];
    this.selected = null;
    this.selectedId = 0;
    this.toast.error(message);
  }

  /**
   * Gợi ý việc tương tự. Nuốt lỗi có chủ ý: đây là khối phụ ở cuối trang, hỏng
   * thì ẩn đi chứ không báo đỏ đè lên tin người dùng đang đọc.
   */
  private loadSimilar(id: number): void {
    this.similar = [];
    this.jobService.getSimilarJobs(id, SIMILAR_LIMIT).subscribe({
      next: (response: ResponseBackend) => {
        // Người dùng có thể đã bấm sang tin khác trong lúc chờ.
        if (id !== this.selectedId) {
          return;
        }
        const list = response.data;
        this.similar = response.success && Array.isArray(list) ? list as Job[] : [];
      },
      error: () => {
        this.similar = [];
      }
    });
  }

  /** Lấy toàn văn một tin cho màn chi tiết. */
  private pick(id: number): void {
    this.selectedId = id;
    this.selected = null;
    this.loading = true;
    this.failed = false;
    this.loadEligibility(id);
    this.loadSimilar(id);

    this.jobService.getJob(id).subscribe({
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
        this.selected = response.data as Job;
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

  // ---------- Ứng tuyển ----------

  /**
   * Hỏi backend xem tin này có nộp được không. Câu trả lời mang theo luôn danh
   * sách CV chọn được và thông tin liên hệ điền sẵn, nên không cần gọi thêm
   * lệnh nào nữa cho biểu mẫu.
   */
  private loadEligibility(postId: number): void {
    this.eligibility = null;
    this.eligibleFor = 0;
    this.formOpen = false;
    this.justApplied = 0;

    if (!this.tokenService.isLoggedIn()) {
      return;
    }
    this.jobService.getEligibility(postId).subscribe({
      next: (response: ResponseBackend) => {
        // Bấm sang tin khác trong lúc lệnh đang bay thì bỏ câu trả lời cũ đi.
        if (postId !== this.selectedId) {
          return;
        }
        if (response.success && response.data) {
          this.eligibility = response.data as ApplyEligibility;
          this.eligibleFor = postId;
        }
      },
      error: () => {
      }
    });
  }

  get canApply(): boolean {
    return this.eligibleFor === this.selectedId && this.eligibility?.canApply === true;
  }

  get blockReason(): string {
    if (this.eligibleFor !== this.selectedId || !this.eligibility || this.eligibility.canApply) {
      return '';
    }
    const reason = this.eligibility.reason ?? '';
    const key = 'jobs.block.' + reason;
    const text = this.translate.instant(key, {date: this.text.dateText(this.eligibility.reapplyAvailableAt)});
    return text === key ? this.translate.instant('jobs.block.OTHER') : text;
  }

  get myResumes(): ResumeSummary[] {
    return this.eligibility?.resumes ?? [];
  }

  /** CV đang chọn là CV tải lên: nộp đơn thì tệp gốc được chia sẻ, phải nói trước. */
  get applyIsUploaded(): boolean {
    return this.myResumes.find(row => row.id === this.applyResumeId)?.resumeSource === 'UPLOADED';
  }

  get isGuest(): boolean {
    return !this.tokenService.isLoggedIn();
  }

  goLogin(): void {
    this.router.navigate(['/login']);
  }

  goTemplates(): void {
    this.router.navigate(['/cv/templates']);
  }

  openForm(): void {
    const ready = this.eligibility;
    if (!ready) {
      return;
    }
    const resumes = this.myResumes;
    // CV chính nếu có, không thì cái lưu gần nhất — backend trả theo thứ tự đó.
    this.applyResumeId = (resumes.find(row => row.primary) ?? resumes[0])?.id ?? 0;
    this.applyName = ready.fullName ?? '';
    this.applyEmail = ready.email ?? '';
    this.applyPhone = ready.phone ?? '';
    this.applyLetter = '';
    this.formOpen = true;
  }

  closeForm(): void {
    this.formOpen = false;
  }

  submitApply(): void {
    if (this.applying || !this.selected) {
      return;
    }
    // Chỉ chặn chỗ rỗng ở đây. Định dạng email và điện thoại để backend nói,
    // vì thông điệp của nó đã chỉ đúng từng trường bằng tiếng Việt.
    if (!this.applyResumeId || !this.applyName.trim() || !this.applyEmail.trim() || !this.applyPhone.trim()) {
      this.toast.warning(this.translate.instant('jobs.applyMissing'));
      return;
    }

    const body: SubmitApplication = {
      resumeSource: 'BUILDER',
      resumeId: this.applyResumeId,
      fullName: this.applyName.trim(),
      email: this.applyEmail.trim(),
      phone: this.applyPhone.trim(),
      coverLetter: this.applyLetter.trim()
    };
    const postId = this.selected.id;
    this.applying = true;

    this.jobService.apply(postId, body).subscribe({
      next: (response: ResponseBackend) => {
        this.applying = false;
        if (!response.success) {
          this.toast.error(response.message);
          return;
        }
        this.formOpen = false;
        this.toast.success(response.message);
        // Hỏi lại điều kiện để nút đổi sang trạng thái đã nộp theo đúng backend.
        // Đặt cờ SAU lệnh này vì nó dọn cờ về 0 ở đầu hàm.
        this.loadEligibility(postId);
        this.justApplied = postId;
      },
      error: (error: HttpErrorResponse) => {
        this.applying = false;
        this.toast.error(error.error?.message ?? this.translate.instant('common.systemError'));
        // Điều kiện có thể đổi giữa lúc hỏi và lúc nộp: người khác vừa nhận offer
        // làm tin đủ người, tin vừa đóng, hay đã có đơn ở tab khác. Lỗi không có
        // mã ổn định nên hỏi lại backend để nút và lời báo nói đúng tình trạng.
        if (error.status === 400 || error.status === 404 || error.status === 409) {
          this.loadEligibility(postId);
        }
      }
    });
  }

  /** Đơn đang có ở đợt hiện tại, để mở thẳng thay vì chỉ báo "đã nộp". */
  get existingApplicationId(): number | null {
    const reason = this.eligibility?.reason;
    return this.eligibleFor === this.selectedId && (reason === 'ALREADY_APPLIED' || reason === 'ALREADY_HIRED')
      ? this.eligibility?.existingApplicationId ?? null
      : null;
  }

  onSearch(): void {
    this.page = 0;
    this.search();
  }

  /**
   * Cả bộ lọc lên đường dẫn. Chỉ ghi thứ khác mặc định, để đường dẫn sạch khi
   * không lọc gì — và để đường về từ màn chi tiết trả đúng kết quả đã rời.
   *
   * Gọi từ trong search() nên lúc dòng tham số phát tín hiệu thì searched đã
   * là từ khoá mới, bộ nghe thấy trùng và không tìm lại lần nữa.
   */
  private writeFilters(): void {
    const params: Params = {};
    if (this.searched) {
      params['keyword'] = this.searched;
    }
    if (this.positionCode) {
      params['pos'] = this.positionCode;
    }
    if (this.levelCode) {
      params['lvl'] = this.levelCode;
    }
    if (this.workType) {
      params['wt'] = this.workType;
    }
    if (this.jobType) {
      params['jt'] = this.jobType;
    }
    if (this.categoryCode) {
      params['cat'] = this.categoryCode;
    }
    if (this.provinceCode) {
      params['prov'] = this.provinceCode;
    }
    if (this.skillCode) {
      params['skill'] = this.skillCode;
    }
    // Bộ lọc khác: cùng luật, chỉ ghi thứ khác mặc định. Lấy từ buildFilter để
    // đường dẫn và thân lệnh không bao giờ nói hai điều khác nhau.
    const filter = this.buildFilter();
    const extra: Record<string, unknown> = {
      ward: filter.wardCode,
      skills: this.skillCodes.join(','),
      benefits: this.benefitCodes.join(','),
      smin: filter.salaryMin,
      smax: filter.salaryMax,
      cur: filter.currency,
      smode: filter.salaryMode,
      neg: filter.includeNegotiable ? 1 : null,
      exp: filter.experienceYears,
      days: filter.postedWithinDays,
      hot: filter.featuredOnly ? 1 : null,
      sort: filter.sort
    };
    for (const [key, value] of Object.entries(extra)) {
      if (value !== null && value !== undefined && value !== '') {
        params[key] = value;
      }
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

  goPage(page: number): void {
    if (page < 0 || page >= this.totalPages || page === this.page) {
      return;
    }
    this.page = page;
    this.search();
  }

  /** Đã đặt bộ lọc nào chưa, để biết có hiện nút bỏ lọc hay không. */
  get hasFilter(): boolean {
    return !!(this.searched || this.positionCode || this.levelCode || this.workType
      || this.jobType || this.categoryCode || this.provinceCode || this.skillCode)
      || this.moreCount > 0;
  }

  /**
   * Số bộ lọc đang bật trong vùng gập lại, hiện cạnh nút mở vùng đó: gập lại
   * rồi thì người dùng vẫn phải biết kết quả đang bị lọc thêm. Thứ tự xếp
   * không phải bộ lọc nên không đếm.
   */
  get moreCount(): number {
    return [
      !!this.wardCode,
      this.skillCodes.length > 0,
      this.benefitCodes.length > 0,
      this.salaryGiven,
      !!this.salaryMode,
      this.experienceYears !== null,
      !!this.postedWithinDays,
      this.featuredOnly
    ].filter(on => on).length;
  }

  toggleMore(): void {
    this.moreOpen = !this.moreOpen;
  }

  /** Bật/tắt một mã trong danh sách chọn nhiều (kỹ năng, quyền lợi). */
  toggleCode(list: 'skillCodes' | 'benefitCodes', code: string): void {
    const current = this[list];
    this[list] = current.includes(code) ? current.filter(row => row !== code) : [...current, code];
    this.onSearch();
  }

  /** Bỏ riêng vùng bộ lọc khác, giữ nguyên dải chính. */
  clearMore(): void {
    this.resetMore();
    this.onSearch();
  }

  private resetMore(): void {
    this.wardCode = '';
    this.skillCodes = [];
    this.benefitCodes = [];
    this.salaryMin = null;
    this.salaryMax = null;
    this.currency = '';
    this.salaryMode = '';
    this.includeNegotiable = false;
    this.experienceYears = null;
    this.postedWithinDays = '';
    this.featuredOnly = false;
    this.sort = '';
  }

  clearFilters(): void {
    this.keyword = '';
    this.positionCode = '';
    this.levelCode = '';
    this.workType = '';
    this.jobType = '';
    this.categoryCode = '';
    this.provinceCode = '';
    this.skillCode = '';
    this.resetMore();
    this.wards = [];
    this.page = 0;
    this.search();
  }

  /**
   * Tên kỹ năng đang lọc, lấy từ chính kết quả trả về. Không có ô chọn kỹ năng
   * nên phải nói ra đang lọc theo gì, kèm chỗ bỏ lọc.
   */
  get skillName(): string {
    const known = this.skills.find(row => row.code === this.skillCode);
    if (known) {
      return known.name;
    }
    for (const job of this.jobs) {
      const hit = (job.skills ?? []).find(row => row.code === this.skillCode);
      if (hit) {
        return hit.name;
      }
    }
    return this.skillCode;
  }

  clearSkill(): void {
    this.skillCode = '';
    this.page = 0;
    this.search();
  }
}
