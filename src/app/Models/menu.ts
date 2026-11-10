// Một mục trong menu chức năng của thanh header.

export interface MenuItem {
  labelKey: string;
  link: string;
  icon: string;
  /** Mục mang huy hiệu số chưa đọc. Hiện chỉ có 'chat' (tin nhắn chưa đọc). */
  badge?: 'chat';
}
