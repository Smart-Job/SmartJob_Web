// Hiển thị tệp gốc của một CV tải lên. CV này được xem theo đúng tệp người dùng
// đã nộp, không dựng lại từ mẫu.

import {CommonModule} from '@angular/common';
import {HttpClient} from '@angular/common/http';
import {Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges} from '@angular/core';
import {DomSanitizer, SafeResourceUrl} from '@angular/platform-browser';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {Subscription} from 'rxjs';
import {ResumeSourceFile} from '../../../Models/resume';
import {FileService} from '../../../Services/fileService';
import {ToastService} from '../../../Services/toastService';

type ViewState = 'none' | 'loading' | 'pdf' | 'other' | 'failed';

/** Backend chỉ nhận PDF và DOCX, và trình duyệt chỉ tự mở được PDF. */
export function isPdfFile(file: ResumeSourceFile | null | undefined): boolean {
  return /\.pdf$/i.test(file?.fileName || file?.key || '');
}

@Component({
  selector: 'app-cv-source-file',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './cv-source-file.component.html',
  styleUrl: './cv-source-file.component.scss'
})
export class CvSourceFileComponent implements OnChanges, OnDestroy {

  @Input() file: ResumeSourceFile | null = null;
  /** Không mở được bản xem. Màn nào có bản thay thế thì nghe sự kiện này. */
  @Output() failed = new EventEmitter<void>();

  state: ViewState = 'none';
  frameUrl: SafeResourceUrl | null = null;
  downloading: boolean = false;

  private objectUrl: string = '';
  private request?: Subscription;

  constructor(private http: HttpClient,
              private sanitizer: DomSanitizer,
              private toast: ToastService,
              private translate: TranslateService) {
  }

  fileService: FileService = new FileService(this.http);

  get fileName(): string {
    return this.file?.fileName || this.file?.key || 'cv';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['file']) {
      this.open();
    }
  }

  ngOnDestroy(): void {
    this.clear();
  }

  /** Tệp DOCX không xem được tại chỗ nên chỉ tải khi người dùng bấm, đỡ tốn cho server. */
  open(): void {
    this.clear();
    if (!this.file?.filePath) {
      this.state = 'none';
      return;
    }
    if (!isPdfFile(this.file)) {
      this.state = 'other';
      return;
    }

    this.state = 'loading';
    this.request = this.fileService.fetchPrivate(this.file.filePath).subscribe({
      next: (blob: Blob) => {
        // Ép kiểu PDF chứ không tin kiểu tệp trả về: tệp có kiểu HTML mà mở trong
        // iframe blob: sẽ chạy script ngay trên origin của ứng dụng.
        this.objectUrl = URL.createObjectURL(new Blob([blob], {type: 'application/pdf'}));
        this.frameUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl);
        this.state = 'pdf';
      },
      error: () => {
        this.state = 'failed';
        this.failed.emit();
      }
    });
  }

  download(): void {
    if (!this.file?.filePath || this.downloading) {
      return;
    }
    if (this.objectUrl) {
      this.save(this.objectUrl);
      return;
    }

    this.downloading = true;
    this.request = this.fileService.fetchPrivate(this.file.filePath).subscribe({
      next: (blob: Blob) => {
        this.downloading = false;
        this.objectUrl = URL.createObjectURL(blob);
        this.save(this.objectUrl);
      },
      error: () => {
        this.downloading = false;
        this.toast.error(this.translate.instant('cvFile.downloadFailed'));
      }
    });
  }

  /** Thẻ <a> tạm: tệp riêng tư cần token nên không thể để liên kết trỏ thẳng vào API. */
  private save(url: string): void {
    const link = document.createElement('a');
    link.href = url;
    link.download = this.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  private clear(): void {
    this.request?.unsubscribe();
    this.request = undefined;
    this.downloading = false;
    this.frameUrl = null;
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = '';
    }
  }
}
