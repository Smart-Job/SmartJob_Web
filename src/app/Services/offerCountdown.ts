// Đếm ngược hạn trả lời lời đề nghị làm việc.
//
// Dùng ở hai chỗ — thẻ đề nghị trong màn chi tiết đơn và bảng "Việc cần làm"
// ở trang chủ — nên cách chia ngày/giờ/phút và ngưỡng "gấp" phải là một, không
// thì cùng một đề nghị mà hai màn nói hai con số khác nhau.

/** Dưới mức này hạn trả lời chuyển sang giọng gấp: đổi màu và đếm tới phút. */
export const OFFER_URGENT_MS = 24 * 60 * 60 * 1000;

export interface OfferLeft {
  /** Đã quá hạn, theo cờ của backend HOẶC theo đồng hồ — trang mở lâu thì hạn trôi qua. */
  expired: boolean;
  /** Còn dưới một ngày. */
  urgent: boolean;
  days: number;
  hours: number;
  minutes: number;
}

/**
 * Còn bao lâu tới hạn trả lời. null khi không có hạn đọc được.
 *
 * Làm tròn XUỐNG tới phút: còn 59 giây thì nói "còn 0 phút" chứ không nói
 * "còn 1 phút" — nói dư thời gian cho một hạn chót là nói sai theo hướng hại
 * người đọc.
 */
export function offerLeft(expiresAt: string | null | undefined, now: number,
                          expiredFlag: boolean = false): OfferLeft | null {
  if (!expiresAt) {
    return expiredFlag ? {expired: true, urgent: true, days: 0, hours: 0, minutes: 0} : null;
  }
  const until = Date.parse(expiresAt);
  if (Number.isNaN(until)) {
    return expiredFlag ? {expired: true, urgent: true, days: 0, hours: 0, minutes: 0} : null;
  }
  const left = until - now;
  if (expiredFlag || left <= 0) {
    return {expired: true, urgent: true, days: 0, hours: 0, minutes: 0};
  }
  const total = Math.floor(left / 60000);
  return {
    expired: false,
    urgent: left < OFFER_URGENT_MS,
    days: Math.floor(total / 1440),
    hours: Math.floor(total % 1440 / 60),
    minutes: total % 60
  };
}

/**
 * Khoá i18n và tham số cho câu đếm ngược. Tách khỏi TranslateService để kiểm
 * thử được mà không cần nạp bản dịch.
 *
 * Còn từ một ngày: "Còn X ngày Y giờ để trả lời" — phút lúc đó là nhiễu.
 * Dưới một ngày: "Còn X giờ Y phút", dưới một giờ: "Còn X phút".
 */
export function offerLeftKey(left: OfferLeft): {key: string; params: Record<string, number>} {
  if (left.expired) {
    return {key: 'apps.offer.leftExpired', params: {}};
  }
  if (left.days) {
    return {key: 'apps.offer.leftDays', params: {days: left.days, hours: left.hours}};
  }
  if (left.hours) {
    return {key: 'apps.offer.leftHours', params: {hours: left.hours, minutes: left.minutes}};
  }
  return {key: 'apps.offer.leftMinutes', params: {minutes: left.minutes}};
}
