// Vạch tiến trình năm bước của một đơn ứng tuyển, dùng ở hai chỗ:
//
// - Hàng danh sách (compact): năm chấm nhỏ, không chữ. Người ta lướt danh sách
//   để biết đơn nào đã đi xa, chữ trạng thái thì viên trạng thái bên cạnh đã nói.
// - Màn chi tiết: đủ năm nhãn, vì ở đó câu hỏi là "đơn của tôi đang ở đâu".
//
// Vì sao là thành phần riêng: màn hồ sơ đã nộp đã sát ngưỡng 10 kB bảng kiểu
// của Angular. Tách vạch ra đây thì bảng kiểu của nó đi theo nó, và cả hai chỗ
// dùng chung một bộ màu thay vì chép hai lần.

import {CommonModule} from '@angular/common';
import {Component, Input, OnChanges} from '@angular/core';
import {TranslateModule, TranslateService} from '@ngx-translate/core';

import {ApplicationHistory, ApplicationStatus, STATUS_TRACK} from '../../../Models/application';
import {isClosedStatus, reachedStep, trackStates, TrackStepState} from '../../../Services/applicationTrack';

@Component({
  selector: 'app-status-track',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './status-track.component.html',
  styleUrl: './status-track.component.scss'
})
export class StatusTrackComponent implements OnChanges {

  @Input({required: true}) status!: ApplicationStatus;

  /**
   * Lịch sử đơn. Chỉ màn chi tiết có; hàng danh sách để null, và đơn đã dừng
   * thì vạch hiện "đã dừng" mà không nói dừng ở bước nào.
   */
  @Input() histories: ApplicationHistory[] | null = null;

  @Input() compact: boolean = false;

  readonly steps: ApplicationStatus[] = STATUS_TRACK;
  states: TrackStepState[] = [];
  closed: boolean = false;
  /** Đơn đã dừng mà không biết dừng ở bước nào (hàng danh sách). */
  unknownStop: boolean = false;

  constructor(private translate: TranslateService) {
  }

  // Tính một lần mỗi khi đầu vào đổi, không tính trong template: hàng danh
  // sách có hai mươi dòng, mỗi vòng kiểm tra thay đổi mà tính lại năm bước cho
  // từng dòng là việc thừa.
  ngOnChanges(): void {
    this.states = trackStates(this.status, this.histories);
    this.closed = isClosedStatus(this.status);
    this.unknownStop = this.closed && reachedStep(this.status, this.histories) < 0;
  }

  statusText(status: string | null | undefined): string {
    if (!status) {
      return '';
    }
    const key = 'apps.status.' + status;
    const text = this.translate.instant(key);
    return text === key ? status : text;
  }

  /**
   * Bản gọn không có chữ nên cần một câu cho trình đọc màn hình: "Bước 3/5:
   * Phỏng vấn", hoặc "Đã dừng: Bị từ chối".
   */
  get compactLabel(): string {
    if (this.closed) {
      return this.translate.instant('apps.trackStopped', {status: this.statusText(this.status)});
    }
    return this.translate.instant('apps.trackStep', {
      n: STATUS_TRACK.indexOf(this.status) + 1,
      total: STATUS_TRACK.length,
      status: this.statusText(this.status)
    });
  }
}
