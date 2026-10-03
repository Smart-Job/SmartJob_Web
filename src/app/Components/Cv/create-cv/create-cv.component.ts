// Màn tạo CV: chọn mẫu, nhập nội dung, xem trước trực tiếp và xuất PDF.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, HostListener, NgZone, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  CV_ACCENT_COLORS,
  CV_TEMPLATES,
  CvData,
  CvTemplateCode,
  CvTemplateInfo,
  createEmptyCv,
  createEmptyEducation,
  createEmptyExperience,
  createEmptyProject,
  createEmptySkill,
  createSampleCv
} from '../../../Models/cv';
import {FILE_TYPE_AVATAR, FileUpload} from '../../../Models/file';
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

const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

const AVATAR_MAX_PX = 400;

@Component({
  selector: 'app-create-cv',
  standalone: true,
  imports: [
    CommonModule, FormsModule, TranslateModule, MenuComponent,
    CvMinimalComponent, CvProfessionalComponent, CvCreativeComponent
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

  experienceLevels: Lookup[] = [];
  levelOpen: boolean = false;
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
    this.loadLookup('POST_EXPERIENCE_LEVEL', list => this.experienceLevels = list);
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

  toggleLevel(event: MouseEvent): void {
    event.stopPropagation();
    this.levelOpen = !this.levelOpen;
  }

  pickLevel(name: string): void {
    this.cv.basics.experienceLevel = name;
    this.levelOpen = false;
  }

  @HostListener('document:click')
  @HostListener('document:keydown.escape')
  closeLevel(): void {
    this.levelOpen = false;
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

    this.fileService.upload(file, FILE_TYPE_AVATAR).subscribe({
      next: (response: ResponseBackend) => {
        this.uploadingAvatar = false;
        if (response.success) {
          const uploaded = response.data as FileUpload;
          this.cv.basics.avatar = toFileUrl(uploaded?.viewUrl ?? '');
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
