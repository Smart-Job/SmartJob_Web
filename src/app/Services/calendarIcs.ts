// Dựng tệp lịch .ics (RFC 5545) ngay trên trình duyệt, để ứng viên thêm buổi
// phỏng vấn vào Google Calendar, Outlook hay lịch của điện thoại.
//
// Không cần API: mọi thứ một sự kiện lịch cần — giờ bắt đầu, giờ kết thúc, nơi
// gặp, ghi chú — đã có sẵn trong buổi phỏng vấn FE vừa tải về.
//
// Ba điều RFC bắt buộc mà các ứng dụng lịch thật sự soi:
// - Dòng kết thúc bằng CRLF, không phải LF. Outlook đọc LF trần thì bỏ cả tệp.
// - Chữ phải thoát dấu "\", ";", "," và xuống dòng — không thoát thì một dấu
//   phẩy trong địa chỉ cắt đôi trường LOCATION.
// - Giờ ghi theo UTC có hậu tố Z, để không phải gửi kèm khối VTIMEZONE và để
//   lịch của người nhận tự đổi về múi giờ của họ.

export interface IcsEvent {
  /** Định danh ổn định: tải lại tệp lần hai thì lịch cập nhật sự kiện cũ chứ không nhân đôi. */
  uid: string;
  start: Date;
  end: Date;
  title: string;
  location?: string | null;
  description?: string | null;
  url?: string | null;
  /** Lúc dựng tệp; để tuỳ chọn cho kiểm thử cố định được. */
  stamp?: Date;
}

/** Thoát chữ theo RFC 5545 mục 3.3.11. Thứ tự quan trọng: dấu "\" phải thoát trước. */
export function escapeIcsText(value: string | null | undefined): string {
  return (value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/** 2026-11-08T03:30:00.000Z → 20261108T033000Z */
export function icsDate(value: Date): string {
  return value.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/**
 * Gập dòng dài hơn 75 octet (RFC 5545 mục 3.1): xuống dòng rồi mở đầu dòng
 * sau bằng một dấu cách.
 *
 * Đếm theo BYTE UTF-8 chứ không theo ký tự — tiếng Việt có dấu chiếm hai, ba
 * byte một chữ — và không bao giờ cắt giữa một chữ, không thì chữ "ệ" vỡ đôi
 * thành hai ký tự rác.
 */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = '';
  let size = 0;
  // Dòng đầu được 75 octet; các dòng sau mất một octet cho dấu cách mở đầu.
  let limit = 75;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > limit) {
      parts.push(current);
      current = '';
      size = 0;
      limit = 74;
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

/** Dựng nguyên tệp VCALENDAR chứa một sự kiện. */
export function buildIcs(event: IcsEvent): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SmartJob//Interview//VI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:' + escapeIcsText(event.uid),
    'DTSTAMP:' + icsDate(event.stamp ?? new Date()),
    'DTSTART:' + icsDate(event.start),
    'DTEND:' + icsDate(event.end),
    'SUMMARY:' + escapeIcsText(event.title)
  ];
  if (event.location) {
    lines.push('LOCATION:' + escapeIcsText(event.location));
  }
  if (event.description) {
    lines.push('DESCRIPTION:' + escapeIcsText(event.description));
  }
  if (event.url) {
    // URL là kiểu URI chứ không phải TEXT: không thoát dấu phẩy, chấm phẩy.
    lines.push('URL:' + event.url.replace(/[\r\n]/g, ''));
  }
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.map(foldIcsLine).join('\r\n') + '\r\n';
}

/**
 * Tải tệp xuống bằng Blob và một thẻ <a> tạm. Thu hồi địa chỉ blob ngay sau
 * đó: để lại thì mỗi lần bấm giữ thêm một bản trong bộ nhớ cho tới khi đóng tab.
 */
export function downloadIcs(fileName: string, content: string): void {
  const blob = new Blob([content], {type: 'text/calendar;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Hoãn một nhịp: vài trình duyệt chỉ bắt đầu đọc blob sau khi click trả về.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
