// Màn sửa CV: gõ trực tiếp trên tờ CV thay vì điền biểu mẫu bên ngoài.
//
// Dữ liệu là bản gốc, HTML chỉ là bề mặt. Mỗi ô trên trang mang data-path trỏ
// vào đúng chỗ trong dữ liệu, nên gõ xong là giá trị chảy về dữ liệu; lúc lưu
// thì dựng lại HTML từ dữ liệu. Nhờ vậy trường nào mẫu không có chỗ hiển thị
// vẫn còn nguyên và vẫn được gửi lên, đổi mẫu cũng không mất.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {AfterViewInit, Component, ElementRef, HostListener, OnInit, ViewChild} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {ResponseBackend} from '../../../Models/response';
import {
  blankProfile,
  ResumeContent,
  ResumeDetail,
  ResumeSectionDefinition,
  ResumeTemplate,
  toResumeContent
} from '../../../Models/resume';
import {
  absoluteFieldsOf,
  blankFor,
  displayDate,
  isDateField,
  listAt,
  readAt,
  renderResume,
  repeatPathsOf,
  writeAt,
  writeRawAt
} from '../../../Services/resumeRenderer';
import {ResumeService, UpdateResumeRequest} from '../../../Services/resumeService';
import {checkResume, normalizeResume, pruneResume, ResumeProblem} from '../../../Services/resumeValidator';
import {ToastService} from '../../../Services/toastService';
import {MenuComponent} from '../../Share/menu/menu.component';

/** Mã mục của backend ứng với từng mảng dữ liệu, dùng để biết giới hạn maxItems. */
const SECTION_OF_LIST: {[list: string]: string} = {
  experiences: 'EXPERIENCE',
  educations: 'EDUCATION',
  skills: 'SKILL',
  projects: 'PROJECT',
  certificates: 'CERTIFICATE',
  languages: 'LANGUAGE'
};

/** Trường không phải chuỗi, cần ô nhập riêng ở bảng phụ. */
const BOOL_FIELDS = ['current'];
const SKIP_FIELDS = ['id', 'avatarFileId'];

// Style nạp vào trong shadow DOM cùng tờ CV. Ô rỗng phải có nhãn mờ và bề rộng
// tối thiểu, không thì nó cao 0 pixel và không có chỗ nào để bấm vào.
const EDIT_STYLE = `<style>
  [data-path] { cursor: text; border-radius: 3px; transition: background-color .12s; }
  [data-path]:hover { background-color: rgba(132, 204, 22, .14); }
  [data-path]:focus { outline: 2px solid #84CC16; outline-offset: 1px; background-color: rgba(132, 204, 22, .07); }
  [data-path]:empty { min-width: 90px; min-height: 1em; display: inline-block; }
  [data-path]:empty::before { content: attr(data-placeholder); color: #A8B5A0; font-style: italic; font-weight: 400; }
  [data-item] { outline-offset: 3px; }
  [data-item].sj-on { outline: 1px dashed rgba(132, 204, 22, .75); }
  [data-path].sj-bad { outline: 2px solid #DC2626; outline-offset: 1px; background-color: rgba(220, 38, 38, .08); }
</style>`;

interface ItemBar {
  itemPath: string;
  repeatPath: string;
  index: number;
  top: number;
  left: number;
  canAdd: boolean;
  canRemove: boolean;
  hasExtra: boolean;
}

interface ExtraField {
  path: string;
  label: string;
  bool: boolean;
}

@Component({
  selector: 'app-cv-edit',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, MenuComponent],
  templateUrl: './cv-edit.component.html',
  styleUrl: './cv-edit.component.scss'
})
export class CvEditComponent implements OnInit, AfterViewInit {

  @ViewChild('host') hostRef!: ElementRef<HTMLDivElement>;
  @ViewChild('wrap') wrapRef!: ElementRef<HTMLDivElement>;

  loading: boolean = true;
  failed: boolean = false;
  saving: boolean = false;
  dirty: boolean = false;

  resumeId: number = 0;
  title: string = '';
  templateRevisionId: number = 0;
  sections: ResumeSectionDefinition[] = [];

  /** Trường của phần cá nhân mà mẫu đang dùng không có chỗ hiển thị. */
  profileExtras: ExtraField[] = [];
  /** Trường của một phần tử mà mẫu không có chỗ hiển thị, mở bằng nút ba chấm. */
  itemExtras: ExtraField[] = [];
  itemExtraPath: string = '';
  bar: ItemBar | null = null;
  problems: ResumeProblem[] = [];

  private content: ResumeContent = {
    profile: blankProfile(), links: [], experiences: [], educations: [],
    skills: [], projects: [], certificates: [], languages: [], sectionItems: []
  };
  private templateHtml: string = '';
  private savedTitle: string = '';
  private shadow: ShadowRoot | null = null;
  private viewReady: boolean = false;
  private pending: boolean = false;

  constructor(private http: HttpClient,
              private route: ActivatedRoute,
              private router: Router,
              private toast: ToastService,
              private translate: TranslateService) {
  }

  resumeService: ResumeService = new ResumeService(this.http);

  ngOnInit() {
    this.resumeId = Number(this.route.snapshot.paramMap.get('id') ?? 0);
    if (!this.resumeId) {
      this.failed = true;
      this.loading = false;
      return;
    }
    this.load();
  }

  ngAfterViewInit() {
    this.shadow = this.hostRef.nativeElement.attachShadow({mode: 'open'});
    this.bindShadowEvents();
    this.viewReady = true;
    if (this.pending) {
      this.paint();
    }
  }

  load(): void {
    this.loading = true;
    this.failed = false;

    this.resumeService.getResume(this.resumeId).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (!response.success || !response.data) {
          this.failed = true;
          this.toast.error(response.message);
          return;
        }
        const detail = response.data as ResumeDetail;
        this.withTemplate(detail, () => this.apply(detail));
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.failed = true;
        this.toast.error(error.error?.message ?? this.translate.instant('common.systemError'));
      }
    });
  }

  /**
   * Backend chỉ trả templateHtml ở bản đầu tiên, bản do mỗi lần lưu sinh ra thì
   * trường này rỗng. Không có HTML mẫu thì không dựng được trang để sửa, nên
   * phải lấy lại mẫu.
   *
   * Hai chặng: danh mục để đổi templateRevisionId thành id của mẫu, rồi lấy
   * từng mẫu để có templateHtml — lệnh tìm kiếm không trả trường đó nữa.
   */
  private withTemplate(detail: ResumeDetail, done: () => void): void {
    if (detail.version.templateHtml) {
      done();
      return;
    }
    this.resumeService.searchTemplates(0, 50, '').subscribe({
      next: (response: ResponseBackend) => {
        const items: ResumeTemplate[] = response.data?.items ?? [];
        const match = items.find(item => item.revisionId === detail.version.templateRevisionId);
        if (!match) {
          // Danh mục chỉ trả bản mới nhất của mỗi mẫu: bản mà CV này gắn vào đã
          // bị thay thì không còn chỗ nào lấy được HTML mẫu nữa.
          this.templateMissing();
          return;
        }
        this.resumeService.getTemplate(match.id).subscribe({
          next: (full: ResponseBackend) => {
            const html = (full.data as ResumeTemplate | undefined)?.templateHtml;
            if (!html) {
              this.templateMissing();
              return;
            }
            detail.version.templateHtml = html;
            done();
          },
          error: () => this.templateMissing()
        });
      },
      error: () => this.templateMissing()
    });
  }

  private templateMissing(): void {
    this.failed = true;
    this.toast.error(this.translate.instant('cvEdit.templateGone'));
  }

  private apply(detail: ResumeDetail): void {
    const version = detail.version;
    this.title = detail.title ?? '';
    this.savedTitle = this.title;
    this.templateRevisionId = version.templateRevisionId;
    this.templateHtml = version.templateHtml ?? '';
    this.sections = version.sectionDefinitions ?? [];
    this.content = toResumeContent(version);
    this.dirty = false;

    this.seedLists();
    this.profileExtras = this.buildProfileExtras();
    this.paint();
  }

  /**
   * Mục nào mẫu có chỗ hiển thị thì phải có sẵn ít nhất một phần tử, kể cả rỗng.
   * Mảng rỗng khiến phần lặp bị xoá khỏi trang, thành ra không còn chỗ nào để
   * bấm vào mà thêm phần tử đầu tiên. Phần tử rỗng sẽ bị bỏ lúc lưu.
   */
  private seedLists(): void {
    for (const path of repeatPathsOf(this.templateHtml)) {
      const list = listAt(this.content, path, true);
      if (list && !list.length) {
        list.push(blankFor(path));
      }
    }
  }

  private paint(): void {
    if (!this.viewReady || !this.shadow) {
      this.pending = true;
      return;
    }
    this.pending = false;
    this.bar = null;
    this.itemExtraPath = '';

    // innerHTML trong shadow DOM không chạy <script>, còn <style> của mẫu thì
    // bị bọc kín trong đây nên không rò ra toàn ứng dụng.
    this.shadow.innerHTML = EDIT_STYLE + renderResume(this.templateHtml, this.content, {editable: true});
    this.addPlaceholders();
  }

  private addPlaceholders(): void {
    for (const slot of Array.from(this.shadow?.querySelectorAll<HTMLElement>('[data-path]') ?? [])) {
      slot.setAttribute('data-placeholder', this.labelOf(slot.getAttribute('data-path') ?? ''));
    }
  }

  // Khoá dịch bỏ số thứ tự và mã mục: experiences.2.position -> experiences.position,
  // sectionItems.AWARD.0.title -> sectionItems.title.
  private labelOf(path: string): string {
    const tokens = path.split('.').filter(token => !/^\d+$/.test(token));
    const key = tokens[0] === 'sectionItems' && tokens.length > 2
      ? `sectionItems.${tokens[tokens.length - 1]}`
      : tokens.join('.');
    return this.translate.instant('cvEdit.ph.' + key);
  }

  private bindShadowEvents(): void {
    const shadow = this.shadow;
    if (!shadow) {
      return;
    }
    shadow.addEventListener('input', event => this.onInput(event));
    shadow.addEventListener('paste', event => this.onPaste(event as ClipboardEvent));
    shadow.addEventListener('keydown', event => this.onKeyDown(event as KeyboardEvent));
    shadow.addEventListener('pointerover', event => this.showBar(event.target));
    shadow.addEventListener('focusin', event => this.showBar(event.target));
  }

  private onInput(event: Event): void {
    const slot = event.target as HTMLElement | null;
    const path = slot?.getAttribute('data-path');
    if (!path) {
      return;
    }
    // Xoá sạch chữ thì trình duyệt vẫn để lại <br>, phần tử không còn khớp :empty
    // nên nhãn mờ không hiện lại. Dọn luôn cho rỗng thật.
    if (slot && !slot.textContent?.trim()) {
      slot.innerHTML = '';
    }
    // Chỉ ghi vào dữ liệu, không dựng lại trang: dựng lại là mất con trỏ đang gõ.
    writeAt(this.content, path, slot?.textContent ?? '');
    this.dirty = true;
  }

  // Dán từ Word mang theo cả thẻ và style; ô sửa chỉ nhận chữ thuần.
  private onPaste(event: ClipboardEvent): void {
    if (!(event.target as HTMLElement)?.hasAttribute('data-path')) {
      return;
    }
    event.preventDefault();
    const text = (event.clipboardData?.getData('text/plain') ?? '').replace(/\s*\n\s*/g, ' ');
    document.execCommand('insertText', false, text);
  }

  // Enter trong ô sửa sinh thẻ <div>/<br>, mà giá trị đọc ra bằng textContent nên
  // dòng mới bị mất lặng lẽ. Chặn luôn, Enter coi như gõ xong ô này.
  private onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && (event.target as HTMLElement)?.hasAttribute('data-path')) {
      event.preventDefault();
      (event.target as HTMLElement).blur();
    }
  }

  private showBar(target: EventTarget | null): void {
    const item = (target as HTMLElement | null)?.closest('[data-item]') as HTMLElement | null;
    if (!item) {
      // Ô ngoài mọi mục, ví dụ họ tên: không có gì để thêm hay bớt.
      this.hideBar();
      return;
    }
    const itemPath = item.getAttribute('data-item') ?? '';
    // pointerover nổ liên tục khi rê chuột trong cùng một mục; dựng lại thanh
    // công cụ mỗi lần là tính lại toạ độ và nhảy giao diện vô ích.
    if (this.bar?.itemPath === itemPath) {
      return;
    }
    const cut = itemPath.lastIndexOf('.');
    const repeatPath = itemPath.slice(0, cut);
    const index = Number(itemPath.slice(cut + 1));
    const list = listAt(this.content, repeatPath) ?? [];
    const max = this.maxItemsOf(repeatPath);

    for (const marked of Array.from(this.shadow?.querySelectorAll('.sj-on') ?? [])) {
      marked.classList.remove('sj-on');
    }
    item.classList.add('sj-on');

    // Hai hình chữ nhật cùng cuộn với nhau nên hiệu của chúng không đổi khi
    // trang cuộn, không cần tính lại theo scrollTop.
    const box = item.getBoundingClientRect();
    const wrap = this.wrapRef.nativeElement.getBoundingClientRect();

    this.bar = {
      itemPath: itemPath,
      repeatPath: repeatPath,
      index: index,
      top: box.top - wrap.top,
      left: box.right - wrap.left,
      canAdd: max === 0 || list.length < max,
      canRemove: list.length > 1,
      hasExtra: this.buildItemExtras(itemPath).length > 0
    };
    if (this.itemExtraPath && this.itemExtraPath !== itemPath) {
      this.itemExtraPath = '';
    }
  }

  private maxItemsOf(repeatPath: string): number {
    const code = repeatPath.startsWith('sectionItems.')
      ? repeatPath.slice('sectionItems.'.length)
      : SECTION_OF_LIST[repeatPath];
    const section = this.sections.find(item => item.code === code);
    return section?.maxItems ?? 0;
  }

  onAdd(): void {
    const bar = this.bar;
    const list = bar ? listAt(this.content, bar.repeatPath, true) : null;
    if (!bar || !list) {
      return;
    }
    list.splice(bar.index + 1, 0, blankFor(bar.repeatPath));
    this.dirty = true;
    this.paint();
    this.focusItem(`${bar.repeatPath}.${bar.index + 1}`);
  }

  onRemove(): void {
    const bar = this.bar;
    const list = bar ? listAt(this.content, bar.repeatPath) : null;
    if (!bar || !list || list.length < 2) {
      return;
    }
    list.splice(bar.index, 1);
    this.dirty = true;
    this.paint();
  }

  private focusItem(itemPath: string): void {
    const slot = this.shadow?.querySelector<HTMLElement>(`[data-item="${itemPath}"] [data-path], [data-item="${itemPath}"][data-path]`);
    slot?.focus();
  }

  toggleItemExtras(): void {
    if (!this.bar) {
      return;
    }
    const open = this.itemExtraPath === this.bar.itemPath;
    this.itemExtraPath = open ? '' : this.bar.itemPath;
    this.itemExtras = open ? [] : this.buildItemExtras(this.bar.itemPath);
  }

  /** Trường của phần tử này mà mẫu đang dùng không in ra, ví dụ cờ "đang làm". */
  private buildItemExtras(itemPath: string): ExtraField[] {
    const item = readAt(this.content, itemPath);
    if (!item || typeof item !== 'object') {
      return [];
    }
    const shown = new Set(
      Array.from(this.shadow?.querySelectorAll<HTMLElement>(`[data-item="${itemPath}"] [data-path], [data-item="${itemPath}"][data-path]`) ?? [])
        .map(slot => (slot.getAttribute('data-path') ?? '').split('.').pop() ?? '')
    );
    return Object.keys(item)
      .filter(field => !shown.has(field) && !SKIP_FIELDS.includes(field))
      .map(field => this.extraField(`${itemPath}.${field}`, field));
  }

  private buildProfileExtras(): ExtraField[] {
    const shown = new Set(absoluteFieldsOf(this.templateHtml));
    return Object.keys(blankProfile())
      .filter(field => !shown.has('profile.' + field) && !SKIP_FIELDS.includes(field))
      .map(field => this.extraField('profile.' + field, field));
  }

  private extraField(path: string, field: string): ExtraField {
    return {path: path, label: this.labelOf(path), bool: BOOL_FIELDS.includes(field)};
  }

  valueOf(path: string): string {
    const value = readAt(this.content, path);
    if (value === null || value === undefined) {
      return '';
    }
    // Ngày lưu dạng ISO nhưng hiện dạng quen mắt, giống hệt ô trên tờ CV.
    const field = path.split('.').pop() ?? '';
    return isDateField(field) ? displayDate(field, String(value)) : String(value);
  }

  flagOf(path: string): boolean {
    return readAt(this.content, path) === true;
  }

  onExtraChange(path: string, value: string | boolean): void {
    if (typeof value === 'boolean') {
      writeRawAt(this.content, path, value);
    } else {
      writeAt(this.content, path, value);
    }
    this.dirty = true;
  }

  onTitleBlur(): void {
    const title = this.title.trim();
    if (!title || title === this.savedTitle) {
      this.title = this.savedTitle;
      return;
    }
    this.resumeService.updateTitle(this.resumeId, title).subscribe({
      next: (response: ResponseBackend) => {
        if (response.success) {
          this.savedTitle = title;
        } else {
          this.title = this.savedTitle;
          this.toast.error(response.message);
        }
      },
      error: (error: HttpErrorResponse) => {
        this.title = this.savedTitle;
        this.toast.error(error.error?.message ?? this.translate.instant('common.systemError'));
      }
    });
  }

  /**
   * Tô đỏ những ô sai. Có lỗi nằm ở trường mẫu không in ra (ngày sinh, điểm) nên
   * không có ô nào trên trang để tô; bảng lỗi bên cạnh mới là chỗ liệt kê đủ.
   */
  private markProblems(): void {
    for (const marked of Array.from(this.shadow?.querySelectorAll('.sj-bad') ?? [])) {
      marked.classList.remove('sj-bad');
    }
    for (const problem of this.problems) {
      this.slotOf(problem.path)?.classList.add('sj-bad');
    }
    const first = this.problems.map(problem => this.slotOf(problem.path)).find(Boolean);
    first?.scrollIntoView({block: 'center', behavior: 'smooth'});
  }

  private slotOf(path: string): HTMLElement | null {
    return this.shadow?.querySelector<HTMLElement>(`[data-path="${path}"]`) ?? null;
  }

  /** Nhãn của một lỗi: tên trường, kèm số thứ tự nếu nó nằm trong danh sách. */
  problemLabel(problem: ResumeProblem): string {
    const index = problem.path.split('.').find(token => /^\d+$/.test(token));
    const field = this.labelOf(problem.path);
    const reason = this.translate.instant('cvEdit.err.' + problem.reason);
    const where = index === undefined
      ? field
      : this.translate.instant('cvEdit.entry', {field: field, no: Number(index) + 1});
    return `${where}: ${reason}`;
  }

  focusProblem(problem: ResumeProblem): void {
    const slot = this.slotOf(problem.path);
    slot?.scrollIntoView({block: 'center', behavior: 'smooth'});
    slot?.focus();
  }

  save(): void {
    // Không có gì đổi thì không gửi. Nút đã ẩn, nhưng Ctrl+S vẫn gọi tới đây.
    if (this.saving || !this.dirty) {
      return;
    }

    const before = JSON.stringify(this.content);
    normalizeResume(this.content);
    // Chuẩn hoá có thể đổi chữ đang hiện trên trang (thêm https://, xoá ngày kết
    // thúc khi đã tích "đang làm") nên phải dựng lại để trang khớp dữ liệu.
    if (JSON.stringify(this.content) !== before) {
      this.paint();
    }

    this.problems = checkResume(this.content);
    if (this.problems.length) {
      this.markProblems();
      this.toast.warning(this.translate.instant('cvEdit.fixFirst', {count: this.problems.length}));
      return;
    }
    this.saving = true;

    this.resumeService.updateResume(this.resumeId, this.buildBody()).subscribe({
      next: (response: ResponseBackend) => {
        this.saving = false;
        if (!response.success) {
          this.toast.error(response.message);
          return;
        }
        this.dirty = false;
        this.problems = [];
        this.toast.success(this.translate.instant('cvEdit.savedToast'));
      },
      error: (error: HttpErrorResponse) => {
        this.saving = false;
        this.toast.error(error.error?.message ?? this.translate.instant('common.systemError'));
      }
    });
  }

  private buildBody(): UpdateResumeRequest {
    const data = pruneResume(this.content);
    return {
      templateRevisionId: this.templateRevisionId,
      html: renderResume(this.templateHtml, data),
      ...data
    };
  }

  goBack(): void {
    this.router.navigate(['/cv/templates']);
  }

  @HostListener('document:keydown', ['$event'])
  onShortcut(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      this.save();
    }
  }

  @HostListener('window:beforeunload', ['$event'])
  onLeave(event: BeforeUnloadEvent): void {
    if (this.dirty) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  hideBar(): void {
    if (!this.itemExtraPath) {
      this.bar = null;
    }
  }
}

