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

/**
 * Thẻ công ty trong danh sách — gọn hơn hẳn hồ sơ đầy đủ.
 *
 * Dùng cho cả khối nổi bật ở trang chủ lẫn trang tìm công ty; hai API trả về
 * cùng một hình dạng.
 */
export interface PublicCompanyCard {
  id: number;
  name: string;
  tradeName?: string | null;
  logoUrl?: string | null;
  provinceCode?: number | null;
  provinceName?: string | null;

  /** Gói ĐANG CÓ HIỆU LỰC. `badgeLabel` thường null với gói miễn phí. */
  planCode?: string | null;
  planName?: string | null;
  badgeLabel?: string | null;
  /** Mức ưu tiên của gói; backend đã xếp sẵn theo nó, FE không xếp lại. */
  listingPriority?: number | null;

  /**
   * Số tin ĐANG NHẬN HỒ SƠ, không phải tổng số tin từng đăng. Khối nổi bật chỉ
   * có công ty còn tin mở; trang tìm kiếm thì có cả công ty đang là 0.
   */
  openPostCount?: number | null;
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
