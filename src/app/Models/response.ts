// Kiểu trả về chuẩn của backend, giữ nguyên như dự án cũ.
export interface ResponseBackend<T = unknown> {
  data: T;
  statusCode: number;
  message: string;
  success: boolean;
}

/** Vỏ phân trang items/totalItems mà phần lớn API search trả về. Trang bắt đầu từ 0. */
export interface PagedItems<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

/** Vỏ Page thô của Spring (content/totalElements/number) mà vài API công khai trả về. */
export interface SpringPage<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}
