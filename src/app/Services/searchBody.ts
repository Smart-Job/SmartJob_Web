// Gọt thân lệnh tìm kiếm trước khi gửi.
//
// Backend đọc enum và ngày bằng Jackson: gửi "" cho một trường enum hay một
// trường Instant là ăn ngay lỗi 400, chứ không được hiểu là "không lọc". Gửi
// null thì qua được, nhưng mỗi màn lại tự nhớ phải đổi "" thành null ở từng
// trường — quên một chỗ là hỏng. Nên quy một luật ở đây: trường nào rỗng thì
// KHÔNG gửi, mọi lệnh tìm đều đi qua hàm này.

/**
 * Bỏ khỏi thân lệnh mọi trường null, undefined, chuỗi chỉ toàn khoảng trắng và
 * mảng rỗng. Giữ nguyên số 0 và false: trang 0 là trang đầu, còn false là một
 * câu trả lời có nghĩa (ví dụ primary: false là "CV không phải CV chính").
 */
export function compactBody<T extends object>(body: T): Partial<T> {
  const out: Partial<T> = {};
  for (const key of Object.keys(body) as (keyof T)[]) {
    const value = body[key];
    if (value === null || value === undefined) {
      continue;
    }
    if (typeof value === 'string' && !value.trim()) {
      continue;
    }
    if (Array.isArray(value) && !value.length) {
      continue;
    }
    out[key] = value;
  }
  return out;
}

/** Ngày dạng YYYY-MM-DD của ô chọn ngày, đọc theo giờ máy. Sai dạng thì null. */
function localDay(value: string, hours: number, minutes: number, seconds: number, ms: number): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((value ?? '').trim());
  if (!match) {
    return null;
  }
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(Number(match[1]), month, day, hours, minutes, seconds, ms);
  // Date tự "lăn" ngày sai (tháng 13, ngày 45) sang ngày khác chứ không báo
  // lỗi; đường dẫn gõ tay mà lọc theo một ngày người dùng không hề chọn thì tệ
  // hơn là bỏ lọc.
  if (Number.isNaN(date.getTime()) || date.getMonth() !== month || date.getDate() !== day) {
    return null;
  }
  return date.toISOString();
}

/**
 * Đầu ngày theo giờ máy, đổi sang Instant cho backend.
 *
 * Ô chọn ngày chỉ cho ngày, còn backend so bằng Instant. Người dùng chọn "từ
 * 05/11" là nghĩa từ 0 giờ ngày 05/11 Ở CHỖ HỌ, không phải 0 giờ UTC — lệch
 * bảy tiếng là mất những đơn nộp buổi sáng hôm đó.
 */
export function dayStartIso(value: string): string | null {
  return localDay(value, 0, 0, 0, 0);
}

/** Cuối ngày theo giờ máy: "đến 05/11" phải gồm cả những gì xảy ra tối 05/11. */
export function dayEndIso(value: string): string | null {
  return localDay(value, 23, 59, 59, 999);
}
