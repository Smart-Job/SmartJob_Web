// Danh mục mẫu CV cho ứng viên: xem trước và chọn một mẫu để tạo CV mới.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {DomSanitizer, SafeHtml} from '@angular/platform-browser';
import {FormsModule} from '@angular/forms';
import {Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {PagedItems, ResponseBackend} from '../../../Models/response';
import {createSampleResume, ResumeTemplate} from '../../../Models/resume';
import {renderResume} from '../../../Services/resumeRenderer';
import {ResumeService} from '../../../Services/resumeService';
import {ToastService} from '../../../Services/toastService';
import {TokenService} from '../../../Services/tokenService';
import {MenuComponent} from '../../Share/menu/menu.component';

interface TemplateCard {
  template: ResumeTemplate;
  preview: SafeHtml | null;
  state: 'loading' | 'ready' | 'none';
}

const PAGE_SIZE = 24;

@Component({
  selector: 'app-cv-templates',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, MenuComponent],
  templateUrl: './cv-templates.component.html',
  styleUrl: './cv-templates.component.scss'
})
export class CvTemplatesComponent implements OnInit {

  cards: TemplateCard[] = [];
  loading: boolean = true;
  failed: boolean = false;
  /** Cả danh mục mẫu cũng đòi token, nên chưa đăng nhập thì mời đăng nhập luôn. */
  needLogin: boolean = false;
  keyword: string = '';
  searched: string = '';
  creatingId: number = 0;

  /** Đánh số lần tải, để HTML mẫu của lần tìm trước không rơi vào lần sau. */
  private loadToken: number = 0;

  tokenService: TokenService = new TokenService();

  constructor(private http: HttpClient,
              private router: Router,
              private sanitizer: DomSanitizer,
              private toast: ToastService,
              private translate: TranslateService) {
  }

  resumeService: ResumeService = new ResumeService(this.http);

  ngOnInit() {
    this.load();
  }

  load(): void {
    this.needLogin = !this.tokenService.isLoggedIn();
    if (this.needLogin) {
      this.loading = false;
      this.cards = [];
      return;
    }

    this.loading = true;
    this.failed = false;
    this.searched = this.keyword.trim();

    this.resumeService.searchTemplates(0, PAGE_SIZE, this.searched).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (!response.success) {
          this.fail(response.message);
          return;
        }
        const items = (response.data as Partial<PagedItems<ResumeTemplate>> | null)?.items ?? [];
        this.cards = items.map(template => ({template: template, preview: null, state: 'loading' as const}));
        this.loadPreviews();
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.fail(error.error?.message ?? this.translate.instant('common.systemError'));
      }
    });
  }

  private fail(message: string): void {
    this.failed = true;
    this.cards = [];
    this.loadToken += 1;
    this.toast.error(message);
  }

  /**
   * Lệnh tìm kiếm chỉ trả phần mô tả mẫu, không còn trả templateHtml, nên phải
   * lấy từng mẫu một để có khung HTML mà dựng bản xem trước. Bắn song song và
   * điền vào khi về, nên lưới thẻ hiện ngay chứ không chờ đủ chín lệnh.
   */
  private loadPreviews(): void {
    const token = ++this.loadToken;

    for (const card of this.cards) {
      this.resumeService.getTemplate(card.template.id).subscribe({
        next: (response: ResponseBackend) => {
          if (token !== this.loadToken) {
            return;
          }
          const html = (response.data as ResumeTemplate | undefined)?.templateHtml;
          if (!html) {
            card.state = 'none';
            return;
          }
          card.preview = this.sanitizer.bypassSecurityTrustHtml(renderResume(html, createSampleResume()));
          card.state = 'ready';
        },
        error: () => {
          if (token === this.loadToken) {
            card.state = 'none';
          }
        }
      });
    }
  }

  goLogin(): void {
    this.router.navigate(['/login']);
  }

  /** Tên và mô tả có hai thứ tiếng, chọn theo ngôn ngữ đang hiển thị. */
  nameOf(template: ResumeTemplate): string {
    return this.isEnglish() ? (template.nameEn || template.name) : template.name;
  }

  noteOf(template: ResumeTemplate): string {
    const note = this.isEnglish() ? template.descriptionEn : template.description;
    return note ?? '';
  }

  onPick(template: ResumeTemplate): void {
    if (this.creatingId) {
      return;
    }
    if (!this.tokenService.isLoggedIn()) {
      this.toast.warning(this.translate.instant('cvTemplates.needLogin'));
      this.router.navigate(['/login']);
      return;
    }

    this.creatingId = template.id;
    const title = this.translate.instant('cvTemplates.newTitle', {name: this.nameOf(template)});

    this.resumeService.createResume(title, template.revisionId).subscribe({
      next: (response: ResponseBackend) => {
        this.creatingId = 0;
        if (response.success) {
          this.toast.success(response.message);
          this.router.navigate(['/cv/edit', (response.data as {id?: number} | null)?.id]);
        } else {
          this.toast.error(response.message);
        }
      },
      error: (error: HttpErrorResponse) => {
        this.creatingId = 0;
        this.toast.error(error.error?.message ?? this.translate.instant('common.systemError'));
      }
    });
  }

  private isEnglish(): boolean {
    return (this.translate.currentLang ?? '').startsWith('en');
  }
}
