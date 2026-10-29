// Đơn vị hành chính lấy từ API addresses. Lệnh này công khai, không cần đăng nhập.

export interface Province {
  code: number;
  name: string;
  nameEn: string;
  divisionType: string;
}

export interface Ward extends Province {
  provinceCode: number;
}
