// Trang công ty công khai: hồ sơ công ty và những việc họ đang tuyển.
//
// Hai lệnh gọi chạy SONG SONG chứ không nối đuôi: hồ sơ và danh sách việc độc
// lập nhau, và nếu danh sách hỏng thì hồ sơ vẫn phải hiện ra được.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnDestroy, OnInit} from '@angular/core';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {Subscription} from 'rxjs';

import {PublicCompany} from '../../../Models/company';
import {Job} from '../../../Models/job';
import {ResponseBackend} from '../../../Models/response';
import {CompanyService} from '../../../Services/companyService';
import {toFileUrl} from '../../../Services/fileService';
import {JobText} from '../../../Services/jobText';
import {MenuComponent} from '../../Share/menu/menu.component';

const PAGE_SIZE = 20;

@Component({
  selector: 'app-company-page',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslateModule, MenuComponent],
  templateUrl: './company-page.component.html',
  styleUrl: './company-page.component.scss'
})
export class CompanyPageComponent implements OnInit, OnDestroy {

  company: PublicCompany | null = null;
  jobs: Job[] = [];

  loading: boolean = true;
  /** 404 nghĩa là không có, bị xoá, HOẶC chưa xác minh — ba thứ một mã. */
  notFound: boolean = false;
  failed: boolean = false;

  /** Danh sách việc hỏng riêng: hồ sơ vẫn hiện, chỉ khối việc là trống. */
  jobsFailed: boolean = false;
  loadingJobs: boolean = false;

  page: number = 0;
  totalPages: number = 0;
  totalJobs: number = 0;

  text: JobText = new JobText(this.translate);

  private routeSub?: Subscription;

  constructor(private http: HttpClient,
              private route: ActivatedRoute,
              private translate: TranslateService) {
  }

  companyService: CompanyService = new CompanyService(this.http);

  ngOnInit(): void {
    // Theo dõi tham số chứ không đọc snapshot một lần: bấm từ một thẻ việc của
    // công ty khác là Angular DÙNG LẠI component này, không dựng lại.
    this.routeSub = this.route.paramMap.subscribe(params => {
      const id = Number(params.get('id') ?? 0);
      if (id > 0) {
        this.load(id);
      } else {
        this.loading = false;
        this.notFound = true;
      }
    });
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
  }

  get companyId(): number {
    return this.company?.id ?? 0;
  }

  load(id: number): void {
    this.loading = true;
    this.notFound = false;
    this.failed = false;
    this.company = null;
    this.page = 0;

    this.companyService.getCompany(id).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (!response.success || !response.data) {
          this.failed = true;
          return;
        }
        this.company = response.data as PublicCompany;
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        if (error.status === 404) {
          this.notFound = true;
        } else {
          this.failed = true;
        }
      }
    });

    this.loadJobs(id, 0);
  }

  loadJobs(id: number, page: number): void {
    this.loadingJobs = true;
    this.jobsFailed = false;

    this.companyService.getCompanyPosts(id, page, PAGE_SIZE).subscribe({
      next: (response: ResponseBackend) => {
        this.loadingJobs = false;
        if (!response.success) {
          this.jobsFailed = true;
          return;
        }
        // Page thô của Spring: content / totalElements, không phải items.
        const data = (response.data ?? {}) as any;
        this.jobs = Array.isArray(data.content) ? data.content as Job[] : [];
        this.totalPages = data.totalPages ?? 0;
        this.totalJobs = data.totalElements ?? 0;
        this.page = page;
      },
      error: () => {
        this.loadingJobs = false;
        this.jobsFailed = true;
      }
    });
  }

  goPage(page: number): void {
    if (page < 0 || page >= this.totalPages || !this.companyId) {
      return;
    }
    this.loadJobs(this.companyId, page);
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  retryJobs(): void {
    if (this.companyId) {
      this.loadJobs(this.companyId, this.page);
    }
  }

  /** Tên hiển thị: tên giao dịch nếu có, không thì tên đăng ký. */
  get displayName(): string {
    return this.company?.tradeName || this.company?.name
      || this.translate.instant('company.unnamed');
  }

  get logoUrl(): string {
    const url = this.company?.logoUrl;
    return url ? toFileUrl(url) : '';
  }

  get initials(): string {
    const parts = this.displayName.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) {
      return '?';
    }
    return (parts[0].charAt(0) + (parts.length > 1 ? parts[parts.length - 1].charAt(0) : ''))
      .toUpperCase();
  }

  get isVerified(): boolean {
    return this.company?.verificationStatus === 'VERIFIED';
  }

  /** Địa chỉ một dòng. Phần nào trống thì bỏ qua, không để lại dấu phẩy thừa. */
  get addressText(): string {
    const place = this.company?.address;
    if (!place) {
      return '';
    }
    return [place.detailAddress, place.ward?.name, place.province?.name]
      .filter(part => !!part && String(part).trim())
      .join(', ');
  }

  /** Địa chỉ web đã có giao thức, để thẻ <a> không hiểu thành đường dẫn nội bộ. */
  get websiteHref(): string {
    const site = (this.company?.website ?? '').trim();
    if (!site) {
      return '';
    }
    return /^https?:\/\//i.test(site) ? site : 'https://' + site;
  }

  get images(): string[] {
    return (this.company?.imageUrls ?? []).filter(url => !!url).map(url => toFileUrl(url));
  }
}
