// Trang tìm công ty. Gõ tên, xem danh sách, bấm vào một thẻ để mở trang công ty.
//
// Từ khoá nằm trên THANH ĐỊA CHỈ chứ không chỉ trong bộ nhớ component: người
// dùng phải chia sẻ được một kết quả tìm, và bấm nút lùi phải quay về lần tìm
// trước thay vì nhảy thẳng ra khỏi trang.

import {CommonModule} from '@angular/common';
import {HttpClient} from '@angular/common/http';
import {Component, OnDestroy, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {Subscription} from 'rxjs';

import {PublicCompanyCard} from '../../../Models/company';
import {ResponseBackend} from '../../../Models/response';
import {CompanyService} from '../../../Services/companyService';
import {MenuComponent} from '../../Share/menu/menu.component';

/** Backend kẹp trong 1–100. */
const PAGE_SIZE = 20;

@Component({
  selector: 'app-company-search',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslateModule, MenuComponent],
  templateUrl: './company-search.component.html',
  styleUrl: './company-search.component.scss'
})
export class CompanySearchComponent implements OnInit, OnDestroy {

  /** Chữ đang gõ trong ô tìm. Khác `keyword`: cái kia là thứ đã gửi đi. */
  typed: string = '';
  keyword: string = '';

  companies: PublicCompanyCard[] = [];
  loading: boolean = true;
  failed: boolean = false;

  page: number = 0;
  totalPages: number = 0;
  totalCompanies: number = 0;

  private querySub?: Subscription;

  constructor(private http: HttpClient,
              private route: ActivatedRoute,
              private router: Router) {
  }

  companyService: CompanyService = new CompanyService(this.http);

  ngOnInit(): void {
    // Đọc từ thanh địa chỉ chứ không từ biến: mở thẳng một đường dẫn có sẵn
    // ?keyword= phải ra đúng kết quả ấy.
    this.querySub = this.route.queryParamMap.subscribe(query => {
      this.keyword = query.get('keyword') ?? '';
      this.typed = this.keyword;
      this.page = Math.max(0, Number(query.get('page') ?? 0) || 0);
      this.load();
    });
  }

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
  }

  load(): void {
    this.loading = true;
    this.failed = false;

    this.companyService.searchCompanies(this.keyword, this.page, PAGE_SIZE).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (!response.success) {
          this.failed = true;
          return;
        }
        // Page thô của Spring: content / totalElements, không phải items.
        const data = (response.data ?? {}) as any;
        this.companies = Array.isArray(data.content) ? data.content as PublicCompanyCard[] : [];
        this.totalPages = data.totalPages ?? 0;
        this.totalCompanies = data.totalElements ?? 0;
      },
      error: () => {
        this.loading = false;
        this.failed = true;
      }
    });
  }

  onSearch(): void {
    // Về trang 0: giữ nguyên số trang cũ với từ khoá mới thường ra trang trống.
    this.go(this.typed.trim(), 0);
  }

  clear(): void {
    this.typed = '';
    this.go('', 0);
  }

  goPage(page: number): void {
    if (page < 0 || page >= this.totalPages) {
      return;
    }
    this.go(this.keyword, page);
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  /** Đổi thanh địa chỉ; queryParamMap ở ngOnInit sẽ tự nạp lại. */
  private go(keyword: string, page: number): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {keyword: keyword || null, page: page || null},
      queryParamsHandling: 'merge'
    });
  }

  /** Tên hiển thị: tên thương mại nếu có, không thì tên đăng ký. */
  nameOf(item: PublicCompanyCard): string {
    return item.tradeName || item.name || '';
  }

  initialsOf(item: PublicCompanyCard): string {
    const parts = this.nameOf(item).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) {
      return '?';
    }
    return (parts[0].charAt(0) + (parts.length > 1 ? parts[parts.length - 1].charAt(0) : ''))
      .toUpperCase();
  }
}
