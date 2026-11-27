// Tính vạch tiến trình năm bước của một đơn ứng tuyển:
// APPLIED → REVIEWING → INTERVIEW → OFFER → HIRED.
//
// Tách khỏi thành phần vì hai nơi cùng vẽ vạch này — hàng danh sách (bản gọn)
// và màn chi tiết (bản đủ chữ) — mà hai nơi đó có lượng dữ liệu khác nhau:
// danh sách không có lịch sử đơn, chi tiết thì có. Một hàm thuần thì kiểm thử
// được mà không phải dựng cả màn.

import {TranslateService} from '@ngx-translate/core';
import {ApplicationHistory, ApplicationStatus, STATUS_TRACK} from '../Models/application';

/**
 * done: đã đi qua · now: đang đứng · stop: đơn dừng hẳn tại đây · next: chưa tới.
 */
export type TrackStepState = 'done' | 'now' | 'stop' | 'next';

/** Đơn đã dừng hẳn: bị từ chối hoặc tự rút. Hai trạng thái này rẽ ngang khỏi vạch. */
export function isClosedStatus(status: ApplicationStatus | string | null | undefined): boolean {
  return status === 'REJECTED' || status === 'WITHDRAWN';
}

/**
 * Chỉ số bước xa nhất đơn đã tới trên vạch.
 *
 * Đơn đang mở thì đó chính là trạng thái hiện tại. Đơn đã dừng thì không còn
 * đứng ở bước nào, nên phải đọc lịch sử: lấy bước tiến xa nhất từng xuất hiện ở
 * cả fromStatus lẫn toStatus — đơn bị từ chối thẳng từ INTERVIEW chỉ để lại
 * một mốc INTERVIEW → REJECTED, toStatus của mốc đó không nói gì về vạch.
 *
 * Trả -1 khi không biết: đơn đã dừng mà không có lịch sử, tức là hàng danh
 * sách (applications/search không trả histories). Lúc đó KHÔNG được đoán là
 * dừng ở bước nộp — đoán sai là nói với ứng viên rằng hồ sơ chưa ai đọc.
 */
export function reachedStep(status: ApplicationStatus | null | undefined,
                            histories: ApplicationHistory[] | null | undefined): number {
  if (!status) {
    return -1;
  }
  if (!isClosedStatus(status)) {
    return STATUS_TRACK.indexOf(status);
  }
  if (!histories) {
    return -1;
  }
  // Đơn nào có lịch sử cũng đã qua bước nộp, kể cả khi mốc SUBMITTED thiếu.
  let reached = 0;
  for (const step of histories) {
    for (const value of [step.fromStatus, step.toStatus]) {
      const at = value ? STATUS_TRACK.indexOf(value) : -1;
      if (at > reached) {
        reached = at;
      }
    }
  }
  return reached;
}

/** Trạng thái của từng bước trong năm bước, theo đúng thứ tự STATUS_TRACK. */
export function trackStates(status: ApplicationStatus | null | undefined,
                            histories: ApplicationHistory[] | null | undefined): TrackStepState[] {
  const now = reachedStep(status, histories);
  const closed = isClosedStatus(status);
  return STATUS_TRACK.map((_, index) => {
    if (index < now) {
      return 'done';
    }
    if (index === now) {
      return closed ? 'stop' : 'now';
    }
    return 'next';
  });
}

/**
 * Tên trạng thái đơn theo ngôn ngữ đang dùng. Trạng thái lạ chưa có bản dịch
 * thì hiện nguyên mã, còn hơn hiện khoá dịch "apps.status.XYZ" ra màn hình.
 */
export function applicationStatusText(translate: TranslateService,
                                      status: string | null | undefined): string {
  if (!status) {
    return '';
  }
  const key = 'apps.status.' + status;
  const text = translate.instant(key);
  return text === key ? status : text;
}
