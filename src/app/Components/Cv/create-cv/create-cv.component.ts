// Màn tạo CV: chọn mẫu, nhập nội dung, xếp lại bố cục, xem trước trực tiếp và
// xuất PDF.
//
// Bố cục xếp được ở hai mức, cả hai bằng cách kéo thả:
//   - Bảng "Sắp xếp mục": đổi thứ tự mục trong khối của nó, hoặc kéo xuống ô
//     ẩn. Mục chỉ đi lại trong khối của mình — xem CV_LAYOUTS trong Models/cv.ts
//     để biết vì sao.
//   - Trong từng mục: kéo tay cầm của một phần tử (một việc làm, một bằng cấp)
//     để đổi thứ tự phần tử đó.
// Cách xếp giữ RIÊNG cho từng mẫu, nên đổi mẫu rồi quay lại là thứ tự cũ còn đó.

import {
  CdkDrag,
  CdkDragDrop,
  CdkDropList,
  DragDropModule,
  moveItemInArray,
  transferArrayItem
} from '@angular/cdk/drag-drop';
import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, NgZone, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  CV_ACCENT_COLORS,
  CV_LAYOUTS,
  CV_SECTION_LABEL,
  CV_TEMPLATES,
  CvArrange,
  CvData,
  CvSectionKey,
  CvTemplateCode,
  CvTemplateInfo,
  createArrange,
  createEmptyCv,
  createEmptyEducation,
  createEmptyExperience,
  createEmptyProject,
  createEmptySkill,
  createSampleCv,
  homeZoneOf
} from '../../../Models/cv';
import {FILE_TYPE_RESUME_AVATAR, FileUpload} from '../../../Models/file';
import {Lookup, LookupType} from '../../../Models/lookup';
import {ResponseBackend} from '../../../Models/response';
import {FileService, toFileUrl} from '../../../Services/fileService';
import {LookupService} from '../../../Services/lookupService';
import {ToastService} from '../../../Services/toastService';
import {TokenService} from '../../../Services/tokenService';
import {MenuComponent} from '../../Share/menu/menu.component';
import {CvCreativeComponent} from '../Templates/creative/cv-creative.component';
import {CvMinimalComponent} from '../Templates/minimal/cv-minimal.component';
import {CvProfessionalComponent} from '../Templates/professional/cv-professional.component';
import {DatePickerComponent} from '../../Share/date-picker/date-picker.component';
import {ComboboxComponent, ComboOption} from '../../Share/combobox/combobox.component';

const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

const AVATAR_MAX_PX = 400;

@Component({
  selector: 'app-create-cv',
  standalone: true,
  imports: [
    CommonModule, FormsModule, TranslateModule, DragDropModule, MenuComponent,
    CvMinimalComponent, CvProfessionalComponent, CvCreativeComponent, DatePickerComponent, ComboboxComponent
  ],
  templateUrl: './create-cv.component.html',
  styleUrl: './create-cv.component.scss'
})
export class CreateCvComponent implements OnInit {
  readonly templates: CvTemplateInfo[] = CV_TEMPLATES;
  readonly accentColors: string[] = CV_ACCENT_COLORS;
  readonly levels: number[] = [1, 2, 3, 4, 5];

  cvTitle: string = 'CV Frontend 2026';
  selectedTemplate: CvTemplateCode = 'MINIMAL';
  cv: CvData = createSampleCv();

  /**
   * Cách xếp mục, giữ RIÊNG cho từng mẫu: mỗi mẫu có khối khác nhau nên một
   * cách xếp dùng chung sẽ vô nghĩa, và đổi mẫu rồi quay lại thì thứ tự cũ vẫn
   * còn. Chính các mảng bên trong là dữ liệu của vùng kéo thả, nên CDK sửa
   * thẳng lên chúng.
   */
  private readonly arranges: {[code: string]: CvArrange} = {};

  /** Mục nào được thả vào khối nào. Dựng lại mỗi lần đổi mẫu. */
  zoneAccepts: ((drag: CdkDrag, drop: CdkDropList) => boolean)[] = [];

  arrangeOpen: boolean = true;

  experienceLevels: Lookup[] = [];
  uploadingAvatar: boolean = false;
  tokenService: TokenService = new TokenService();

  openSections: {[key: string]: boolean} = {
    basics: true,
    experience: true,
    education: false,
    skills: false,
    projects: false
  };

  constructor(private http: HttpClient,
              private toast: ToastService,
              private translate: TranslateService,
              private zone: NgZone) {
  }

  lookupService: LookupService = new LookupService(this.http);
  fileService: FileService = new FileService(this.http);

  ngOnInit() {
    this.buildAccepts();
    this.loadLookup('POST_EXPERIENCE_LEVEL', list => this.experienceLevels = list);
  }

  /* ---------- Sắp xếp mục ---------- */

  /** Cách xếp của mẫu đang chọn, dựng lần đầu khi mẫu đó được mở tới. */
  get arrange(): CvArrange {
    const code = this.selectedTemplate;
    if (!this.arranges[code]) {
      this.arranges[code] = createArrange(code);
    }
    return this.arranges[code];
  }

  /**
   * Mỗi khối chỉ nhận những mục mà mẫu vẽ cho chính khối ấy.
   *
   * Không có luật này thì kéo mục kỹ năng từ dải màu sang cột chính là mang
   * theo cách vẽ của dải màu: chữ trắng trên nền trắng. Luật nằm ở khối nhận
   * nên kéo vào là bị chặn ngay, không phải kéo xong mới báo.
   */
  private buildAccepts(): void {
    const code = this.selectedTemplate;
    this.zoneAccepts = CV_LAYOUTS[code].map((_, index) =>
      (drag: CdkDrag) => homeZoneOf(code, drag.data as CvSectionKey) === index);
  }

  zoneLabel(index: number): string {
    const zone = CV_LAYOUTS[this.selectedTemplate][index];
    return this.translate.instant(zone ? zone.labelKey : 'cv.zoneAll');
  }

  sectionLabel(key: CvSectionKey): string {
    return this.translate.instant(CV_SECTION_LABEL[key]);
  }

  onZoneDrop(event: CdkDragDrop<CvSectionKey[]>): void {
    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
    } else {
      transferArrayItem(event.previousContainer.data, event.container.data,
        event.previousIndex, event.currentIndex);
    }
  }

  /** Đổi thứ tự bằng bàn phím: CDK không kéo được bằng bàn phím. */
  onChipKey(event: KeyboardEvent, keys: CvSectionKey[], index: number): void {
    const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    const target = index + step;
    if (!step || target < 0 || target >= keys.length) {
      return;
    }
    event.preventDefault();
    moveItemInArray(keys, index, target);

    // Angular dựng lại danh sách nên thẻ cũ bị thay: trả con trỏ bàn phím về
    // đúng tay cầm vừa bấm, nếu không nhịp sau không bấm tiếp được.
    const handle = (event.target as HTMLElement | null)?.getAttribute('data-handle');
    if (handle) {
      setTimeout(() => document.querySelector<HTMLElement>(`[data-handle="${handle}"]`)?.focus());
    }
  }

  hideSection(keys: CvSectionKey[], index: number): void {
    transferArrayItem(keys, this.arrange.hidden, index, this.arrange.hidden.length);
  }

  /** Hiện lại một mục đã ẩn, trả về đúng khối mà mẫu vẽ nó. */
  showSection(index: number): void {
    const arrange = this.arrange;
    const home = homeZoneOf(this.selectedTemplate, arrange.hidden[index]);
    const zone = arrange.zones[home];
    if (!zone) {
      return;
    }
    transferArrayItem(arrange.hidden, zone, index, zone.length);
  }

  /** Thả một phần tử trong một mục: đổi thứ tự ngay trên dữ liệu. */
  onEntryDrop<T>(event: CdkDragDrop<T[]>): void {
    moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
  }

  private loadLookup(lookupType: LookupType, assign: (list: Lookup[]) => void): void {
    this.lookupService.getLookup(lookupType).subscribe({
      next: (response: ResponseBackend) => {
        if (response.success) {
          assign(Array.isArray(response.data) ? response.data : []);
        } else {
          console.log(response.message);
        }
      },
      error: (error: HttpErrorResponse) => {
        console.log('Error: ' + error.message);
      }
    });
  }

  /**
   * Lựa chọn cho ô cấp bậc. Giá trị là TÊN cấp bậc (CV lưu chữ chứ không lưu
   * mã); '' là chưa chọn. CV cũ mang một tên không còn trong danh mục thì vẫn
   * giữ tên đó làm một lựa chọn, để ô không bỗng hiện trống.
   */
  get experienceLevelOptions(): ComboOption[] {
    const options: ComboOption[] = [{value: '', label: this.translate.instant('cv.chooseOption')},
      ...this.experienceLevels.map(item => ({value: item.name, label: item.name}))];
    const current = this.cv.basics.experienceLevel;
    if (current && !options.some(option => option.value === current)) {
      options.push({value: current, label: current});
    }
    return options;
  }

  toggleSection(key: string): void {
    this.openSections[key] = !this.openSections[key];
  }

  onPickAvatar(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    input.value = '';

    if (!file) {
      return;
    }
    // files/upload đòi token. Chặn ngay tại đây thay vì để 401 đá người dùng
    // sang màn đăng nhập giữa lúc đang soạn dở CV.
    if (!this.tokenService.isLoggedIn()) {
      this.toast.warning(this.translate.instant('cv.avatarNeedLogin'));
      return;
    }
    if (!AVATAR_TYPES.includes(file.type)) {
      this.toast.error(this.translate.instant('cv.avatarWrongType'));
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      this.toast.error(this.translate.instant('cv.avatarTooBig'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => this.shrinkAvatar(reader.result as string);
    reader.onerror = () => this.zone.run(() =>
      this.toast.error(this.translate.instant('cv.avatarFailed')));
    reader.readAsDataURL(file);
  }

  removeAvatar(): void {
    this.cv.basics.avatar = '';
  }

  private shrinkAvatar(dataUrl: string): void {
    const image = new Image();

    image.onload = () => {
      const side = Math.min(image.width, image.height);
      const size = Math.min(AVATAR_MAX_PX, side);

      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;

      const context = canvas.getContext('2d');
      if (!context) {
        this.zone.run(() => this.toast.error(this.translate.instant('cv.avatarFailed')));
        return;
      }

      context.drawImage(image,
        (image.width - side) / 2, (image.height - side) / 2, side, side,
        0, 0, size, size);

      canvas.toBlob(blob => {
        if (!blob) {
          this.zone.run(() => this.toast.error(this.translate.instant('cv.avatarFailed')));
          return;
        }
        this.zone.run(() => this.uploadAvatar(blob));
      }, 'image/jpeg', .85);
    };

    image.onerror = () => this.zone.run(() =>
      this.toast.error(this.translate.instant('cv.avatarFailed')));

    image.src = dataUrl;
  }

  /**
   * Gửi ảnh đã thu nhỏ lên files/upload rồi lưu đường dẫn server trả về. Không
   * nhét base64 vào dữ liệu CV nữa: một ảnh 400px mã hoá base64 vẫn nặng vài
   * chục KB và sẽ nằm luôn trong cột JSON của bảng cv, đọc CV nào cũng phải tải.
   */
  private uploadAvatar(blob: Blob): void {
    const file = new File([blob], 'avatar.jpg', {type: 'image/jpeg'});
    this.uploadingAvatar = true;

    this.fileService.upload(file, FILE_TYPE_RESUME_AVATAR).subscribe({
      next: (response: ResponseBackend) => {
        this.uploadingAvatar = false;
        if (response.success) {
          const uploaded = response.data as FileUpload;
          this.cv.basics.avatar = toFileUrl(uploaded?.filePath ?? '');
        } else {
          this.toast.error(response.message);
        }
      },
      error: (error: HttpErrorResponse) => {
        this.uploadingAvatar = false;
        this.toast.error(error.error?.message ?? this.translate.instant('cv.avatarFailed'));
      }
    });
  }

  selectTemplate(code: CvTemplateCode): void {
    this.selectedTemplate = code;
    this.buildAccepts();
  }

  selectAccent(color: string): void {
    this.cv.accentColor = color;
  }

  addExperience(): void {
    this.cv.experience.push(createEmptyExperience());
  }

  removeExperience(index: number): void {
    this.cv.experience.splice(index, 1);
  }

  addEducation(): void {
    this.cv.education.push(createEmptyEducation());
  }

  removeEducation(index: number): void {
    this.cv.education.splice(index, 1);
  }

  addSkill(): void {
    this.cv.skills.push(createEmptySkill());
  }

  removeSkill(index: number): void {
    this.cv.skills.splice(index, 1);
  }

  addProject(): void {
    this.cv.projects.push(createEmptyProject());
  }

  removeProject(index: number): void {
    this.cv.projects.splice(index, 1);
  }

  onUseSample(): void {
    this.cv = createSampleCv();
  }

  onClear(): void {
    this.cv = createEmptyCv();
  }

  onDownloadPdf(): void {
    const previousTitle = document.title;
    const restore = () => {
      document.title = previousTitle;
      window.removeEventListener('afterprint', restore);
    };

    document.title = this.cvTitle.trim() || this.cv.basics.fullName.trim() || 'CV';
    window.addEventListener('afterprint', restore);
    window.print();
  }

  onSave(): void {
    console.log('save cv: ', {
      title: this.cvTitle,
      templateCode: this.selectedTemplate,
      data: this.cv
    });
    this.toast.info('Giao diện đang chạy thử, chưa nối API lưu CV.');
  }
}
