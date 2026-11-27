// Chữ cái đầu của một cái tên, dùng thay ảnh khi không có logo hay ảnh đại diện.
//
// Lấy chữ đầu của từ đầu tiên và từ cuối cùng, viết hoa: "Công ty ABC" → "CA",
// "Minh" → "M". Nhiều màn cùng vẽ ô chữ cái này, nên cách tính phải giống hệt
// nhau — gom về đây để sửa một chỗ là mọi màn đổi theo.

/**
 * `empty` là thứ trả về khi tên rỗng: phần lớn màn hiện "?", còn vài chỗ (thẻ
 * công ty, mẫu CV) muốn để trống hẳn.
 */
export function nameInitials(name: string, empty: string = '?'): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) {
    return empty;
  }
  const first = parts[0].charAt(0);
  const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
  return (first + last).toUpperCase();
}
