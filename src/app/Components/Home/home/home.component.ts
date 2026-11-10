// Trang chủ: dải số liệu, từ khoá tìm nhiều, nhóm ngành và việc nổi bật — tất
// cả lấy từ API home của backend, không còn con số hay nhãn viết cứng nào.
//
// Ba lệnh chạy song song chứ không nối đuôi: GET /home cho số liệu, từ khoá và
// nhóm ngành; GET /home/featured-jobs cho khối việc; GET /addresses/provinces
// cho ô chọn nơi làm. Khối nào hỏng thì chỉ khối đó báo hỏng, ba khối còn lại
// vẫn hiện.
//
// Việc nổi bật chấm điểm theo CV: backend không tự chọn CV, FE phải nói dùng
// CV nào. Đã đăng nhập thì hỏi CV chính trước rồi mới gọi; chưa đăng nhập hoặc
// chưa có CV thì gọi không kèm, backend trả danh sách chung với personalized =
// false và lúc đó trang không được nói đây là việc hợp hồ sơ của ai cả.
//
// Dải kêu gọi "Đăng ký miễn phí" chỉ dành cho khách: người đã đăng nhập mà vẫn
// bị mời tạo tài khoản thì trang đang không biết mình đang nói với ai.

import {CommonModule} from '@angular/common';
import {HttpClient} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import {Params, Router, RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {Province} from '../../../Models/address';
import {PublicCompanyCard} from '../../../Models/company';
import {HomeCategory, HomeFeaturedJobs, HomeJob, HomeKeyword, HomeStats} from '../../../Models/home';
import {ResponseBackend} from '../../../Models/response';
import {ResumeSummary} from '../../../Models/resume';
import {AddressService} from '../../../Services/addressService';
import {CompanyService} from '../../../Services/companyService';
import {HomeService} from '../../../Services/homeService';
import {JobText} from '../../../Services/jobText';
import {ResumeService} from '../../../Services/resumeService';
import {TokenService} from '../../../Services/tokenService';
import {EndPageComponent} from '../../Share/end-page/end-page.component';
import {ComboboxComponent, ComboOption} from '../../Share/combobox/combobox.component';
import {MenuComponent} from '../../Share/menu/menu.component';
import {TodoPanelComponent} from '../todo-panel/todo-panel.component';
import {EmployerBandComponent} from '../employer-band/employer-band.component';

const FEATURED_LIMIT = 6;
const CATEGORY_LIMIT = 6;
const KEYWORD_LIMIT = 6;
/** Backend kẹp trong 1–20; 8 vừa đủ hai hàng bốn thẻ trên màn rộng. */
const COMPANY_LIMIT = 8;

/**
 * Biểu tượng cho ô nhóm ngành, tra theo mã nhóm của backend. Nhóm nào chưa có
 * hình riêng thì dùng chiếc cặp chung ở DEFAULT_ICON, không bỏ trống ô.
 */
const CATEGORY_ICONS: Record<string, string> = {
  INFORMATION_TECHNOLOGY: 'm9 8-4 4 4 4M15 8l4 4-4 4',
  SALES_BUSINESS_DEVELOPMENT: 'M4 19V9M10 19V5M16 19v-7M22 19H2',
  CUSTOMER_SERVICE: 'M4.5 13v-1a7.5 7.5 0 0 1 15 0v1M4.5 13h2.2v5.2H4.5A1.5 1.5 0 0 1 3 16.7v-2.2A1.5 1.5 0 0 1 4.5 13M19.5 13h-2.2v5.2h2.2a1.5 1.5 0 0 0 1.5-1.5v-2.2a1.5 1.5 0 0 0-1.5-1.5',
  MARKETING_COMMUNICATIONS: 'M3 6.5h18M3 12h18M3 17.5h11',
  DESIGN_CREATIVE: 'M4 20.2l1.3-4.4L15.7 5.4a2 2 0 0 1 2.9 2.9L8.4 18.9 4 20.2Z',
  FINANCE_ACCOUNTING_BANKING: 'M12 3v18M16.5 7.5c0-1.9-2-3-4.5-3s-4.5 1.1-4.5 3 2 2.8 4.5 3.4 4.5 1.5 4.5 3.4-2 3-4.5 3-4.5-1.1-4.5-3',
  HUMAN_RESOURCES_ADMINISTRATION: 'M12 4.4a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2M5 19.6a7 7 0 0 1 14 0',
  LEGAL: 'M12 4v16M6 8l-3 6h6ZM18 8l-3 6h6ZM5 20h14M8.5 6.2 12 5l3.5 1.2',
  MANUFACTURING_ENGINEERING: 'M4 20V9.5l5 3V9.5l5 3V9.5l5 3V20ZM7 5.5h3l-.6 4H7.6Z',
  CONSTRUCTION_ARCHITECTURE_REAL_ESTATE: 'M3 20h18M5 20V9.5L12 4l7 5.5V20M10 20v-5.2h4V20',
  LOGISTICS_IMPORT_EXPORT_PURCHASING: 'M2.5 16V8h10v8ZM12.5 16V10.5h4L20 14v2ZM6.5 19a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2M16.5 19a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2',
  HEALTHCARE_PHARMACEUTICALS: 'M9.5 3.5h5V9h5.5v5H14.5v5.5h-5V14H4V9h5.5Z',
  EDUCATION_TRAINING: 'M2.5 8.5 12 4.5l9.5 4L12 12.5ZM6.5 10.8V16c0 1.4 2.5 2.6 5.5 2.6s5.5-1.2 5.5-2.6v-5.2M20.5 9v5',
  HOSPITALITY_F_B_TOURISM: 'M6 3.5v7a2.5 2.5 0 0 0 5 0v-7M8.5 13v7.5M8.5 3.5v7M17.5 3.5c-1.4 1.4-2 3-2 5s.6 2.5 2 2.5v9.5',
  SERVICES_GENERAL_LABOR: 'M14.5 3.5a4.2 4.2 0 0 0-5 5.4l-6 6 2.6 2.6 6-6a4.2 4.2 0 0 0 5.4-5l-2.6 2.6-2.4-2.4Z',
  MEDIA_TRANSLATION: 'M3.5 5.5h11v9h-11ZM6 8.5h6M6 11.5h4M15 18.5h5.5v-9H17M12 18.5h3',
  AGRICULTURE_ENERGY_ENVIRONMENT: 'M12 20.5V11M12 11c0-4 2.5-6.5 7-6.5 0 4.5-2.5 6.5-7 6.5M12 14.5c0-3-2-5-5.5-5 0 3.5 2 5 5.5 5',
  MANAGEMENT_OPERATIONS: 'M12 4.2a2 2 0 1 1 0 4 2 2 0 0 1 0-4M12 8.2v3.3M5 19.8v-2.4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v2.4M12 11.5v3.9M5 19.8h0M19 19.8h0'
};
const DEFAULT_ICON = 'M3.5 8.5h17v10.2h-17zM9 8.5V6.2a1.6 1.6 0 0 1 1.6-1.6h2.8A1.6 1.6 0 0 1 15 6.2v2.3M3.5 13h17';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, CommonModule, TranslateModule, MenuComponent, EndPageComponent, RouterLink,
    TodoPanelComponent, EmployerBandComponent, ComboboxComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent implements OnInit {
  // Hai o cua thanh tim kiem o dau trang.
  keyword: string = '';
  /** Mã tỉnh đang chọn ở ô nơi làm; rỗng là không lọc. */
  location: string = '';

  /** Số ô xám giữ chỗ lúc đang tải, để trang không giật khi dữ liệu về. */
  readonly ghosts: number[] = [0, 1, 2, 3, 4, 5];

  loading: boolean = true;
  failed: boolean = false;
  stats: HomeStats | null = null;
  keywords: HomeKeyword[] = [];
  categories: HomeCategory[] = [];
  provinces: Province[] = [];

  jobsLoading: boolean = true;
  jobsFailed: boolean = false;
  featured: HomeFeaturedJobs | null = null;

  constructor(private http: HttpClient, private router: Router, private translate: TranslateService) {
  }

  homeService: HomeService = new HomeService(this.http);
  addressService: AddressService = new AddressService(this.http);
  resumeService: ResumeService = new ResumeService(this.http);
  tokenService: TokenService = new TokenService();

  /**
   * Đã đăng nhập hay chưa, đọc một lần khi dựng màn.
   *
   * Không gọi thẳng tokenService trong template: template chạy lại mỗi vòng
   * kiểm tra thay đổi, mà mỗi lần gọi là một lần đọc và phân tích localStorage.
   * Trạng thái này cũng không đổi giữa đời một lần mở trang — thoát ra là nạp
   * lại cả trang.
   */
  readonly loggedIn: boolean = this.tokenService.isLoggedIn();
  /** Đổi tin tuyển dụng thành chữ, dùng chung với màn tìm việc. */
  text: JobText = new JobText(this.translate);

  companyService: CompanyService = new CompanyService(this.http);

  /** Công ty nổi bật. Rỗng thì KHÔNG dựng dải — dải trống tệ hơn không có. */
  companies: PublicCompanyCard[] = [];

  ngOnInit() {
    this.loadHome();
    this.loadProvinces();
    this.loadFeatured();
    this.loadCompanies();
  }

  /**
   * Công ty nổi bật. Nuốt lỗi có chủ ý: đây là một dải phụ giữa trang chủ,
   * hỏng thì ẩn đi chứ không dựng một khối rỗng hay báo đỏ.
   */
  loadCompanies(): void {
    this.companyService.getFeatured(COMPANY_LIMIT).subscribe({
      next: (response: ResponseBackend) => {
        const list = response.data;
        this.companies = response.success && Array.isArray(list)
          ? list as PublicCompanyCard[]
          : [];
      },
      error: () => {
        this.companies = [];
      }
    });
  }

  /** Tên hiển thị: tên thương mại nếu có, không thì tên đăng ký. */
  companyName(item: PublicCompanyCard): string {
    return item.tradeName || item.name || '';
  }

  /** Backend có công ty đã xác minh mà tên null; thẻ không được để trống tên. */
  companyLabel(item: PublicCompanyCard): string {
    return this.companyName(item) || this.translate.instant('home.companyUnnamed');
  }

  companyInitials(item: PublicCompanyCard): string {
    const parts = this.companyName(item).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) {
      return '';
    }
    return (parts[0].charAt(0) + (parts.length > 1 ? parts[parts.length - 1].charAt(0) : ''))
      .toUpperCase();
  }

  loadHome(): void {
    this.loading = true;
    this.failed = false;

    this.homeService.getHome().subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (!response.success || !response.data) {
          this.failed = true;
          return;
        }
        this.stats = response.data.stats ?? null;
        this.keywords = this.trimKeywords(response.data.popularKeywords ?? []);
        // Chỉ hiện nhóm đang có tin: ô nhóm ngành là đường dẫn sang bộ lọc, dẫn
        // sang một danh sách rỗng thì thà đừng hiện.
        this.categories = (response.data.topCategories ?? [])
          .filter((row: HomeCategory) => row.jobCount > 0)
          .slice(0, CATEGORY_LIMIT);
      },
      // Trang chủ hỏng thì nói ngay trong khối hỏng, không bắn toast: đây là
      // màn người ta mở đầu tiên, một hộp báo lỗi bật lên mỗi lần vào là phiền.
      error: () => {
        this.loading = false;
        this.failed = true;
      }
    });
  }

  /**
   * Một chữ chỉ được hiện một lần. Backend trả từ khoá theo hai loại, nên
   * "Customer service" ra hai lần — một là kỹ năng, một là vị trí. Hai liên
   * kết chữ giống hệt nhau cạnh nhau thì người đọc tưởng trang bị lỗi, mà lại
   * không có cách nào nhìn ra chúng lọc khác nhau. Giữ cái đến trước.
   */
  private trimKeywords(rows: HomeKeyword[]): HomeKeyword[] {
    const seen = new Set<string>();
    const kept: HomeKeyword[] = [];
    for (const row of rows) {
      const name = (row.name ?? '').trim().toLowerCase();
      if (!name || seen.has(name)) {
        continue;
      }
      seen.add(name);
      kept.push(row);
      if (kept.length >= KEYWORD_LIMIT) {
        break;
      }
    }
    return kept;
  }

  /** Lựa chọn cho ô nơi làm. Mã tỉnh để dạng chữ, như ô chọn cũ trả về. */
  get locationOptions(): ComboOption[] {
    return [{value: '', label: this.translate.instant('home.searchLocation')},
      ...this.provinces.map(province => ({value: String(province.code), label: province.name}))];
  }

  /** Hỏng thì ô nơi làm tự ẩn, không chặn phần còn lại của trang. */
  private loadProvinces(): void {
    this.addressService.getProvinces().subscribe({
      next: (response: ResponseBackend) => this.provinces = (response.data ?? []) as Province[],
      error: () => this.provinces = []
    });
  }

  loadFeatured(): void {
    this.jobsLoading = true;
    this.jobsFailed = false;

    if (!this.tokenService.isLoggedIn()) {
      this.askFeatured(0);
      return;
    }
    // Hỏi CV chính trước. Không có CV, hay lệnh này hỏng, thì vẫn lấy danh sách
    // chung — khối việc không được biến mất chỉ vì người ta chưa tạo CV.
    this.resumeService.searchResumes(0, 1, '', true).subscribe({
      next: (response: ResponseBackend) => {
        const rows: ResumeSummary[] = response.data?.items ?? [];
        this.askFeatured(rows[0]?.id ?? 0);
      },
      error: () => this.askFeatured(0)
    });
  }

  private askFeatured(resumeId: number): void {
    this.homeService.getFeaturedJobs(FEATURED_LIMIT, resumeId).subscribe({
      next: (response: ResponseBackend) => {
        this.jobsLoading = false;
        if (!response.success || !response.data) {
          this.jobsFailed = true;
          return;
        }
        this.featured = response.data as HomeFeaturedJobs;
      },
      error: () => {
        this.jobsLoading = false;
        this.jobsFailed = true;
      }
    });
  }

  get jobs(): HomeJob[] {
    return this.featured?.jobs ?? [];
  }

  /** Chỉ nói "hợp với hồ sơ của bạn" khi backend thật sự đã chấm theo CV. */
  get personalized(): boolean {
    return this.featured?.personalized === true;
  }

  catIcon(code: string): string {
    return CATEGORY_ICONS[code] ?? DEFAULT_ICON;
  }

  /** Từ khoá là kỹ năng hay vị trí, hai bộ lọc khác nhau của màn tìm việc. */
  keywordQuery(row: HomeKeyword): Params {
    return row.type === 'SKILL' ? {skill: row.code} : {pos: row.code};
  }

  countText(value: number): string {
    return this.text.countText(value);
  }

  onSearch() {
    const params: Params = {};
    const keyword = this.keyword.trim();
    if (keyword) {
      params['keyword'] = keyword;
    }
    if (this.location) {
      params['prov'] = this.location;
    }
    this.router.navigate(['/jobs'], {queryParams: params});
  }
}
