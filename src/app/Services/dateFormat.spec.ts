import {
  formatDate, formatDateTime, formatMonthYear, formatTime, toDate, toDateKey, toDateTimeKey, toMonthKey, weekdayName,
  dateKeyInZone, formatDateTimeInZone, formatTimeInZone
} from './dateFormat';

describe('dateFormat — ngày hiện dd/MM/yyyy', () => {

  it('ngày trần yyyy-MM-dd đọc theo giờ máy, không lùi một ngày', () => {
    const at = toDate('2026-03-01');
    expect(at?.getFullYear()).toBe(2026);
    expect(at?.getMonth()).toBe(2);
    expect(at?.getDate()).toBe(1);
    expect(formatDate('2026-03-01')).toBe('01/03/2026');
  });

  it('ghép tay dd/MM/yyyy và dd/MM/yyyy HH:mm, không theo ngôn ngữ trình duyệt', () => {
    const at = new Date(2026, 10, 5, 7, 3);
    expect(formatDate(at)).toBe('05/11/2026');
    expect(formatTime(at)).toBe('07:03');
    expect(formatDateTime(at)).toBe('05/11/2026 07:03');
    expect(formatDateTime('2026-11-05T19:45')).toBe('05/11/2026 19:45');
  });

  it('mốc ISO có múi giờ đổi về giờ máy', () => {
    const iso = new Date(2026, 0, 31, 23, 30).toISOString();
    expect(formatDateTime(iso)).toBe('31/01/2026 23:30');
  });

  it('tháng hiện MM/yyyy', () => {
    expect(formatMonthYear('2024-06')).toBe('06/2024');
    expect(formatMonthYear('2024-06-15')).toBe('06/2024');
  });

  it('rỗng hoặc hỏng thì trả chuỗi rỗng', () => {
    expect(formatDate(null)).toBe('');
    expect(formatDate('')).toBe('');
    expect(formatDate('không phải ngày')).toBe('');
    expect(formatDateTime(undefined)).toBe('');
    expect(formatMonthYear('')).toBe('');
  });

  it('khoá giá trị theo giờ máy', () => {
    const at = new Date(2026, 0, 2, 3, 4);
    expect(toDateKey(at)).toBe('2026-01-02');
    expect(toMonthKey(at)).toBe('2026-01');
    expect(toDateTimeKey(at)).toBe('2026-01-02T03:04');
  });

  it('tên thứ theo ngôn ngữ ứng dụng', () => {
    // 10/11/2026 là thứ Ba.
    expect(weekdayName('2026-11-10', 'en')).toBe('Tuesday');
    expect(weekdayName('', 'vi')).toBe('');
  });
});

describe('dateFormat — giờ Việt Nam cố định cho chat', () => {

  it('UTC đổi sang Asia/Ho_Chi_Minh (+7) bất kể giờ máy', () => {
    expect(formatDateTimeInZone('2026-11-10T03:01:00Z')).toBe('10/11/2026 10:01');
    expect(formatTimeInZone('2026-11-10T03:01:00Z')).toBe('10:01');
  });

  it('qua nửa đêm thì sang ngày hôm sau', () => {
    expect(formatDateTimeInZone('2026-11-10T17:30:00Z')).toBe('11/11/2026 00:30');
    expect(dateKeyInZone('2026-11-10T17:30:00Z')).toBe('2026-11-11');
  });

  it('giá trị hỏng thì trả chuỗi rỗng', () => {
    expect(formatDateTimeInZone(null)).toBe('');
    expect(formatDateTimeInZone('không phải ngày')).toBe('');
  });
});
