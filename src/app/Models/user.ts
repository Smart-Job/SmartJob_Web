export interface User {
  id: number;
  email: string;
  fullName: string;

  /* ---------- Hồ sơ cá nhân (thêm 04/11/2026) ---------- */

  /** null khi chưa khai. Backend nhận 9–15 chữ số, cho phép dấu + ở đầu. */
  phone?: string | null;
  /** YYYY-MM-DD, không ở tương lai. */
  dateOfBirth?: string | null;
  avatarFileId?: number | null;
  avatarUrl?: string | null;

  role: string;
  roleNames: string[];
  permissions: string[];
  active: boolean;
  emailVerified: boolean;
  /**
   * Cách đăng nhập của phiên này, do FE ghi lại vì API không trả. Phiên đăng nhập
   * trước khi có trường này thì không có giá trị.
   */
  loginMethod?: 'PASSWORD' | 'GOOGLE';
  accessToken: string;
  refreshToken: string;
}

/** Hồ sơ trả về từ auth/me — giống User nhưng không kèm token. */
export type Profile = Omit<User, 'accessToken' | 'refreshToken' | 'loginMethod'>;
