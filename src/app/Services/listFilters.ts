// Nhớ bộ lọc của một màn danh sách trong sessionStorage.
//
// Màn chi tiết mở từ danh sách cần đường quay về đúng bộ lọc người dùng vừa
// chọn. Mỗi màn tự quyết lưu những gì và dưới khoá nào; ở đây chỉ lo phần đọc
// ghi, vốn giống hệt nhau ở mọi màn.

import {Params} from '@angular/router';

/** Ghi bộ lọc. Trình duyệt chặn lưu trữ thì đường về mất bộ lọc, không hỏng gì thêm. */
export function saveListQuery(key: string, params: Params): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(params));
  } catch {
    // Bỏ qua: chỉ mất tiện ích quay về, màn vẫn chạy bình thường.
  }
}

/** Đọc lại bộ lọc đã ghi; chưa có hoặc hỏng thì trả về bộ lọc rỗng. */
export function recallListQuery(key: string): Params {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? '{}') as Params;
  } catch {
    return {};
  }
}
