// Màn thông tin cá nhân: xem hồ sơ tài khoản và đổi mật khẩu.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {ResponseBackend} from '../../../Models/response';
import {Profile} from '../../../Models/user';
import {FileService, toFileUrl} from '../../../Services/fileService';
import {ToastService} from '../../../Services/toastService';
import {ProfilePatch, UserService} from '../../../Services/userService';
import {MenuComponent} from '../../Share/menu/menu.component';
import {formatDate, toDateKey} from '../../../Services/dateFormat';
import {DatePickerComponent} from '../../Share/date-picker/date-picker.component';

const MIN_PASSWORD = 8;
const MAX_NAME = 100;

/** 9–15 chữ số, cho phép một dấu + ở đầu. Đúng luật backend nói. */
const PHONE_SHAPE = /^\+?\d{9,15}$/;

/** Ảnh đại diện. Backend có hạn riêng; đây chỉ để chặn sớm cho đỡ mất công tải. */
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, MenuComponent, DatePickerComponent],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss'
})
export class ProfileComponent implements OnInit {

  readonly minPassword: number = MIN_PASSWORD;

  profile: Profile | null = null;
  loading: boolean = true;
  failed: boolean = false;

  /* ---------- Sửa hồ sơ ---------- */

  editing: boolean = false;
  savingProfile: boolean = false;
  uploadingAvatar: boolean = false;

  formName: string = '';
  formPhone: string = '';
  formBirth: string = '';

  /**
   * Ảnh đại diện đang chọn trong lúc sửa.
   *
   * `undefined` = chưa đụng tới (PATCH sẽ KHÔNG gửi trường này), `null` = xoá
   * ảnh, số = ảnh mới vừa tải lên. Ba trạng thái khác nhau, không gộp được:
   * gộp "chưa đụng" với "xoá" là mỗi lần lưu tên lại xoá mất ảnh.
   */
  pickedAvatarId: number | null | undefined = undefined;
  pickedAvatarUrl: string = '';

  /** Hôm nay, chặn trên của ô ngày sinh — backend từ chối ngày ở tương lai. */
  // Theo lịch MÁY: toISOString là giờ UTC, ở Việt Nam trước 7 giờ sáng nó còn là hôm qua.
  readonly today: string = toDateKey(new Date());

  /** Ngày sinh hiện cho người đọc: dd/MM/yyyy. */
  get birthText(): string {
    const value = this.profile?.dateOfBirth ?? '';
    return formatDate(value) || value;
  }

  currentPassword: string = '';
  newPassword: string = '';
  confirmPassword: string = '';
  savingPassword: boolean = false;

  constructor(private http: HttpClient,
              private toast: ToastService,
              private translate: TranslateService) {
  }

  userService: UserService = new UserService(this.http);
  /** Đăng nhập bằng Google thì không có mật khẩu hiện tại để xác nhận. */
  googleLogin: boolean = false;
  fileService: FileService = new FileService(this.http);

  ngOnInit() {
    this.googleLogin = this.userService.tokenService.getUser()?.loginMethod === 'GOOGLE';
    this.load();
  }

  load(): void {
    this.loading = true;
    this.failed = false;

    // users/me chứ không phải auth/me: cùng kiểu trả về, nhưng đây là khu hồ
    // sơ và nó mới là nơi backend bảo đảm có đủ phone / dateOfBirth / avatar.
    this.userService.getProfile().subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (response.success) {
          this.profile = this.readProfile(response.data);
        } else {
          this.failed = true;
          this.toast.error(response.message);
        }
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.failed = true;
        this.toast.error(error.error?.message ?? this.translate.instant('common.systemError'));
      }
    });
  }

  /* ---------- Sửa hồ sơ ---------- */

  startEdit(): void {
    this.formName = this.profile?.fullName ?? '';
    this.formPhone = this.profile?.phone ?? '';
    this.formBirth = this.profile?.dateOfBirth ?? '';
    this.pickedAvatarId = undefined;
    this.pickedAvatarUrl = '';
    this.editing = true;
  }

  cancelEdit(): void {
    this.editing = false;
    this.pickedAvatarId = undefined;
    this.pickedAvatarUrl = '';
  }

  /** Ảnh đang hiện: ảnh vừa chọn nếu có, không thì ảnh của hồ sơ. */
  get avatarUrl(): string {
    if (this.pickedAvatarId === null) {
      return '';
    }
    return this.pickedAvatarUrl || this.profile?.avatarUrl || '';
  }

  get nameError(): string {
    const name = this.formName.trim();
    if (!name) {
      return 'profile.nameRequired';
    }
    return name.length > MAX_NAME ? 'profile.nameTooLong' : '';
  }

  get phoneError(): string {
    const phone = this.formPhone.trim();
    return phone && !PHONE_SHAPE.test(phone) ? 'profile.phoneBad' : '';
  }

  get birthError(): string {
    return this.formBirth && this.formBirth > this.today ? 'profile.birthFuture' : '';
  }

  get canSaveProfile(): boolean {
    return !this.savingProfile && !this.uploadingAvatar
      && !this.nameError && !this.phoneError && !this.birthError;
  }

  /** Tải ảnh lên trước, chỉ giữ lại id — PATCH chạy sau, lúc bấm Lưu. */
  onPickAvatar(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      this.toast.error(this.translate.instant('profile.avatarTooBig'));
      return;
    }

    this.uploadingAvatar = true;
    this.fileService.upload(file, 'avatar').subscribe({
      next: (response: ResponseBackend) => {
        this.uploadingAvatar = false;
        const id = (response.data as any)?.id;
        if (!response.success || typeof id !== 'number') {
          this.toast.error(response.message || this.translate.instant('profile.avatarFailed'));
          return;
        }
        this.pickedAvatarId = id;
        this.pickedAvatarUrl = toFileUrl((response.data as any)?.filePath ?? '');
      },
      error: (error: HttpErrorResponse) => {
        this.uploadingAvatar = false;
        this.toast.error(error.error?.message ?? this.translate.instant('profile.avatarFailed'));
      }
    });
  }

  removeAvatar(): void {
    this.pickedAvatarId = null;
    this.pickedAvatarUrl = '';
  }

  /**
   * Lưu hồ sơ.
   *
   * Chỉ nhét vào thân những trường THẬT SỰ đổi: PATCH coi trường vắng mặt là
   * "giữ nguyên" và `null` là "xoá", nên dội cả biểu mẫu lên là xoá nhầm thứ
   * người dùng không đụng tới.
   */
  onSaveProfile(): void {
    if (!this.canSaveProfile || !this.profile) {
      return;
    }

    const patch: ProfilePatch = {};
    const name = this.formName.trim();
    if (name !== this.profile.fullName) {
      patch.fullName = name;
    }

    const phone = this.formPhone.trim();
    const oldPhone = this.profile.phone ?? '';
    if (phone !== oldPhone) {
      // Chuỗi rỗng KHÔNG hợp lệ với backend; muốn xoá thì phải là null.
      patch.phone = phone || null;
    }

    const birth = this.formBirth || '';
    if (birth !== (this.profile.dateOfBirth ?? '')) {
      patch.dateOfBirth = birth || null;
    }

    if (this.pickedAvatarId !== undefined) {
      patch.avatarFileId = this.pickedAvatarId;
    }

    if (!Object.keys(patch).length) {
      this.editing = false;
      return;
    }

    this.savingProfile = true;
    this.userService.updateProfile(patch).subscribe({
      next: (response: ResponseBackend) => {
        this.savingProfile = false;
        if (!response.success) {
          this.toast.error(response.message);
          return;
        }
        // Dùng hồ sơ trong response chứ không tự vá tại chỗ: avatarUrl do
        // backend dựng, FE không đoán được.
        this.profile = this.readProfile(response.data) ?? this.profile;
        // Thanh menu đọc tên và ảnh từ bản lưu ở máy, không gọi API — không
        // ghi lại thì ảnh mới chỉ hiện sau lần đăng nhập sau.
        if (this.profile) {
          this.userService.storeProfile(this.profile);
        }
        this.editing = false;
        this.pickedAvatarId = undefined;
        this.pickedAvatarUrl = '';
        this.toast.success(response.message);
      },
      error: (error: HttpErrorResponse) => {
        this.savingProfile = false;
        const errors: string[] = Array.isArray(error.error?.errors) ? error.error.errors : [];
        this.toast.error(error.error?.message ?? this.translate.instant('common.systemError'), errors);
      }
    });
  }

  get initials(): string {
    const parts = (this.profile?.fullName ?? '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) {
      return '?';
    }
    const first = parts[0].charAt(0);
    const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
    return (first + last).toUpperCase();
  }

  get passwordError(): string {
    if (!this.newPassword && !this.confirmPassword) {
      return '';
    }
    if (this.newPassword.length > 0 && this.newPassword.length < MIN_PASSWORD) {
      return 'profile.passwordTooShort';
    }
    if (this.confirmPassword && this.newPassword !== this.confirmPassword) {
      return 'profile.passwordMismatch';
    }
    return '';
  }

  get canChangePassword(): boolean {
    return !this.googleLogin
      && !this.savingPassword
      && !!this.currentPassword
      && this.newPassword.length >= MIN_PASSWORD
      && this.newPassword === this.confirmPassword;
  }

  onChangePassword(): void {
    if (!this.canChangePassword) {
      return;
    }
    this.savingPassword = true;

    this.userService.changePassword(this.currentPassword, this.newPassword, this.confirmPassword).subscribe({
      next: (response: ResponseBackend) => {
        this.savingPassword = false;
        if (response.success) {
          this.currentPassword = '';
          this.newPassword = '';
          this.confirmPassword = '';
          this.toast.success(response.message);
        } else {
          this.toast.error(response.message);
        }
      },
      error: (error: HttpErrorResponse) => {
        this.savingPassword = false;
        const errors: string[] = Array.isArray(error.error?.errors) ? error.error.errors : [];
        this.toast.error(error.error?.message ?? this.translate.instant('common.systemError'), errors);
      }
    });
  }

  /** Nhận cả `data` phẳng lẫn `data.user` để khỏi phụ thuộc backend chốt kiểu nào. */
  private readProfile(data: any): Profile | null {
    const info = data?.user ?? data;
    return info && typeof info === 'object' ? info as Profile : null;
  }
}
