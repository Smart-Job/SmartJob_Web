import {CommonModule} from '@angular/common';
import {Component, NgZone} from '@angular/core';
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
import {ToastService} from '../../../Services/toastService';
import {MenuComponent} from '../../Share/menu/menu.component';
import {CvCreativeComponent} from '../Templates/creative/cv-creative.component';
import {CvMinimalComponent} from '../Templates/minimal/cv-minimal.component';
import {CvProfessionalComponent} from '../Templates/professional/cv-professional.component';

// Chỉ nhận ba định dạng ảnh mọi trình duyệt đều vẽ được. Kiểm theo file.type cho
// nhanh ở phía giao diện; backend vẫn phải tự kiểm lại bằng magic bytes, vì
// file.type chỉ là phần mở rộng trình duyệt đoán ra, người dùng đổi được.
const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

// Cạnh tối đa sau khi thu nhỏ. Ảnh vuông 400px nén JPEG 85% còn khoảng 40-60KB,
// đủ nét cho khổ A4 in ra mà không làm chuỗi base64 phình lên vài MB.
const AVATAR_MAX_PX = 400;

/**
 * Màn chung "Tạo CV": chọn mẫu ở cột trái, nhập nội dung ở giữa, xem trước ở
 * cột phải. Đổi mẫu không đụng gì tới dữ liệu — cùng một đối tượng `cv` được
 * truyền sang component mẫu khác, đó là toàn bộ ý tưởng của màn hình này.
 *
 * Hiện chưa gọi API: onSave() mới chỉ ghi ra console. Nối backend sau chỉ cần
 * sửa đúng hàm đó, không phải động vào template nào.
 */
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
export class CreateCvComponent {
  readonly templates: CvTemplateInfo[] = CV_TEMPLATES;
  readonly accentColors: string[] = CV_ACCENT_COLORS;
  readonly levels: number[] = [1, 2, 3, 4, 5];

  cvTitle: string = 'CV Frontend 2026';
  selectedTemplate: CvTemplateCode = 'MINIMAL';
  cv: CvData = createSampleCv();

  // Mở sẵn hai mục đầu, các mục sau để người dùng tự bung ra cho đỡ rối mắt.
  openSections: {[key: string]: boolean} = {
    basics: true,
    experience: true,
    education: false,
    skills: false,
    projects: false
  };

  constructor(private toast: ToastService,
              private translate: TranslateService,
              private zone: NgZone) {
  }

  toggleSection(key: string): void {
    this.openSections[key] = !this.openSections[key];
  }

  /* ---------- Ảnh đại diện ---------- */

  onPickAvatar(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    // Xoá giá trị của input ngay: nếu không, chọn lại đúng file vừa xoá sẽ không
    // bắn ra event 'change' nào (trình duyệt thấy giá trị không đổi).
    input.value = '';

    if (!file) {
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

  /**
   * Cắt ảnh thành hình vuông ở giữa rồi thu về tối đa AVATAR_MAX_PX.
   *
   * Cắt vuông vì cả ba mẫu CV đều vẽ ảnh trong khung tròn — để nguyên ảnh chữ
   * nhật thì `object-fit: cover` của CSS vẫn cắt, nhưng ta phải cõng theo phần
   * ảnh không bao giờ được nhìn thấy trong chuỗi base64.
   *
   * zone.run: hai lớp callback (FileReader rồi Image) nên bọc lại cho chắc, để
   * Angular chắc chắn vẽ lại khung xem trước. Cùng lý do với zone.run ở
   * login.component.ts khi nhận callback của Google.
   */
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

      const shrunk = canvas.toDataURL('image/jpeg', .85);
      this.zone.run(() => {
        this.cv.basics.avatar = shrunk;
      });
    };

    image.onerror = () => this.zone.run(() =>
      this.toast.error(this.translate.instant('cv.avatarFailed')));

    image.src = dataUrl;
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

  /**
   * Xuất PDF bằng chính hộp thoại in của trình duyệt — người dùng chọn
   * "Save as PDF" / "Lưu dưới dạng PDF" ở mục máy in.
   *
   * Không dùng jsPDF hay html2canvas: hai thư viện đó chụp trang thành ảnh
   * bitmap, nên chữ bị mờ, không bôi đen copy được, file nặng gấp nhiều lần.
   * Các mẫu CV vốn đã dựng ở khổ A4 thật nên chỉ cần khối @media print trong
   * SCSS gỡ phần soạn thảo đi và bỏ thu nhỏ là ra đúng bản in 1:1, chữ vector.
   */
  onDownloadPdf(): void {
    // Trình duyệt lấy document.title làm tên file mặc định khi lưu PDF. Đổi tạm
    // sang tên CV rồi trả lại ở sự kiện afterprint — trả lại ngay sau
    // window.print() thì có trình duyệt đã kịp đọc tên cũ.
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
    // Chỗ nối API sau này. Toàn bộ nội dung CV nằm gọn trong `this.cv`, cộng
    // thêm tên CV và mã mẫu đang chọn — đúng ba thứ cần gửi lên server.
    console.log('save cv: ', {
      title: this.cvTitle,
      templateCode: this.selectedTemplate,
      data: this.cv
    });
    this.toast.info('Giao diện đang chạy thử, chưa nối API lưu CV.');
  }
}
