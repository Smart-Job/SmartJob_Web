// Hồ sơ công ty CÔNG KHAI — những gì ai cũng xem được ở trang công ty.
//
// KHÁC hẳn hồ sơ công ty bên app doanh nghiệp: response công khai không có
// tài khoản chủ sở hữu, ID tệp, giấy tờ hay lịch sử xác minh. Đừng chép kiểu
// từ app kia sang.

import {JobPlace} from './job';

/** Địa chỉ trong hồ sơ công khai. Mọi phần đều có thể trống. */
export interface PublicCompanyAddress {
  id?: number;
  detailAddress?: string | null;
  longitude?: number | null;
  latitude?: number | null;
  ward?: JobPlace | null;
  province?: JobPlace | null;
}

export interface PublicCompany {
  id: number;
  companyType?: string | null;
  taxCode?: string | null;
  name: string;
  tradeName?: string | null;
  tradeNameSameAsRegisteredName?: boolean;

  website?: string | null;
  noWebsite?: boolean;

  activityFieldCodes?: string[] | null;
  mainActivityCode?: string | null;
  market?: string | null;
  targetCustomers?: string | null;
  phone?: string | null;

  address?: PublicCompanyAddress | null;
  logoUrl?: string | null;
  noLogo?: boolean;

  description?: string | null;
  employeeBenefits?: string | null;
  imageUrls?: string[] | null;

  verificationStatus?: string | null;

  /** Số tin còn nhận hồ sơ, không bị quản trị ẩn. Dùng cho nhãn "Đang tuyển N". */
  openPostCount?: number | null;
}
