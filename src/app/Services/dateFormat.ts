// Cách hiện ngày giờ cho người dùng, dùng chung cả ứng dụng.
//
// Mọi ngày đều hiện dd/MM/yyyy (có giờ thì thêm HH:mm), bất kể trình duyệt đặt
// ngôn ngữ gì hay ứng dụng đang ở tiếng Việt hay tiếng Anh. Vì thế ở đây ghép
// chuỗi bằng tay chứ không dùng toLocaleDateString: en-US sẽ đảo thành
// MM/dd/yyyy, còn vài trình duyệt chèn dấu chấm hay khoảng trắng lạ.
//
// Các hàm này chỉ để HIỂN THỊ. Giá trị gửi lên API vẫn giữ nguyên dạng cũ.

/** Ngày trần 'yyyy-MM-dd' (có thể kèm 'THH:mm'), KHÔNG mang múi giờ. */
const LOCAL_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?$/;

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * Đọc giá trị ngày thành Date theo giờ máy.
 *
 * Chuỗi trần 'yyyy-MM-dd' mà đưa thẳng vào new Date() thì trình duyệt hiểu là
 * nửa đêm UTC, ở múi giờ âm sẽ lùi một ngày. Nên chuỗi trần (không múi giờ) tự
 * tách tay; chuỗi có múi giờ hay có giây thì để Date đọc như cũ.
 */
export function toDate(value: string | Date | null | undefined): Date | null {
  if (value == null || value === '') {
    return null;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const text = String(value).trim();
  const local = LOCAL_PATTERN.exec(text);
  const at = local
    ? new Date(Number(local[1]), Number(local[2]) - 1, Number(local[3]),
      Number(local[4] ?? 0), Number(local[5] ?? 0))
    : new Date(text);
  return Number.isNaN(at.getTime()) ? null : at;
}

/** dd/MM/yyyy, hoặc chuỗi rỗng khi không đọc được. */
export function formatDate(value: string | Date | null | undefined): string {
  const at = toDate(value);
  return at ? `${pad(at.getDate())}/${pad(at.getMonth() + 1)}/${at.getFullYear()}` : '';
}

/** HH:mm, đồng hồ 24 giờ. */
export function formatTime(value: string | Date | null | undefined): string {
  const at = toDate(value);
  return at ? `${pad(at.getHours())}:${pad(at.getMinutes())}` : '';
}

/** dd/MM/yyyy HH:mm. */
export function formatDateTime(value: string | Date | null | undefined): string {
  const at = toDate(value);
  return at ? `${formatDate(at)} ${formatTime(at)}` : '';
}

/** MM/yyyy từ 'yyyy-MM' (hoặc một ngày đầy đủ). */
export function formatMonthYear(value: string | Date | null | undefined): string {
  if (typeof value === 'string') {
    const month = /^(\d{4})-(\d{2})$/.exec(value.trim());
    if (month) {
      return `${month[2]}/${month[1]}`;
    }
  }
  const at = toDate(value);
  return at ? `${pad(at.getMonth() + 1)}/${at.getFullYear()}` : '';
}

/**
 * Khoá 'yyyy-MM-dd' theo giờ MÁY. Không dùng toISOString: nó đổi sang UTC nên
 * ở múi giờ dương (Việt Nam là +7) trước 7 giờ sáng sẽ lùi mất một ngày.
 */
export function toDateKey(at: Date): string {
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
}

/** Khoá 'yyyy-MM' theo giờ máy. */
export function toMonthKey(at: Date): string {
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}`;
}

/** Khoá 'yyyy-MM-ddTHH:mm' theo giờ máy — dạng ô datetime-local từng trả về. */
export function toDateTimeKey(at: Date): string {
  return `${toDateKey(at)}T${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

/** Tên thứ theo ngôn ngữ đang dùng, ví dụ "Thứ Ba" / "Tuesday". */
export function weekdayName(value: string | Date | null | undefined, lang: string | undefined,
                            style: 'long' | 'short' = 'long'): string {
  const at = toDate(value);
  return at ? at.toLocaleDateString(appLocale(lang), {weekday: style}) : '';
}

/** Mã vùng cho Intl ứng với ngôn ngữ của ứng dụng. */
export function appLocale(lang: string | undefined): string {
  return (lang ?? '').startsWith('en') ? 'en-GB' : 'vi-VN';
}

// ---------- Theo một múi giờ cố định ----------
//
// Mấy hàm trên đọc giờ theo MÁY người dùng. Chat cần giờ Việt Nam bất kể máy
// đặt múi giờ nào: hai bên nói chuyện phải thấy cùng một mốc "09:15".

/** Múi giờ hiển thị của chat. */
export const APP_TIME_ZONE = 'Asia/Ho_Chi_Minh';

interface ZoneParts {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
}

const zoneFormatters = new Map<string, Intl.DateTimeFormat>();

function zoneParts(value: string | Date | null | undefined, timeZone: string): ZoneParts | null {
  const at = toDate(value);
  if (!at) {
    return null;
  }
  let formatter = zoneFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    });
    zoneFormatters.set(timeZone, formatter);
  }
  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(at)) {
    parts[part.type] = part.value;
  }
  return {
    year: parts['year'],
    month: parts['month'],
    day: parts['day'],
    // Vài trình duyệt cũ in nửa đêm là "24".
    hour: parts['hour'] === '24' ? '00' : parts['hour'],
    minute: parts['minute']
  };
}

/** dd/MM/yyyy HH:mm theo múi giờ cho trước (mặc định giờ Việt Nam). */
export function formatDateTimeInZone(value: string | Date | null | undefined,
                                     timeZone: string = APP_TIME_ZONE): string {
  const p = zoneParts(value, timeZone);
  return p ? `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}` : '';
}

/** HH:mm theo múi giờ cho trước. */
export function formatTimeInZone(value: string | Date | null | undefined,
                                 timeZone: string = APP_TIME_ZONE): string {
  const p = zoneParts(value, timeZone);
  return p ? `${p.hour}:${p.minute}` : '';
}

/** Khoá 'yyyy-MM-dd' theo múi giờ cho trước, để so "cùng ngày". */
export function dateKeyInZone(value: string | Date | null | undefined,
                              timeZone: string = APP_TIME_ZONE): string {
  const p = zoneParts(value, timeZone);
  return p ? `${p.year}-${p.month}-${p.day}` : '';
}
