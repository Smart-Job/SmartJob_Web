// Mô hình tin tuyển dụng theo API posts của backend.
//
// Hai API posts/search và posts/{id} trả về cùng một hình dạng, không có trường
// nào chỉ riêng bản chi tiết, nên cả danh sách lẫn khung chi tiết dùng chung
// kiểu này.

import {Lookup} from './lookup';

export interface JobCompany {
  id: number;
  name: string;
  tradeName: string | null;
  logoUrl: string | null;
  verificationStatus: string;
}

export interface JobPlace {
  code: number;
  name: string;
  nameEn: string;
  divisionType: string;
}

export interface JobLocation {
  id: number;
  detailAddress: string | null;
  longitude: number | null;
  latitude: number | null;
  ward: JobPlace | null;
  province: JobPlace | null;
}

/**
 * Mức lương. salaryMode quyết định đọc trường nào: RANGE thì dùng min và max,
 * các kiểu khác dùng amount; thiếu cả ba thì coi như thoả thuận.
 */
export interface JobSalary {
  id: number;
  min: number | null;
  max: number | null;
  amount: number | null;
  currency: string | null;
  period: string | null;
  salaryMode: string | null;
  salaryTarget: string | null;
}

export interface Job {
  id: number;
  employerId: number;
  company: JobCompany | null;
  location: JobLocation | null;
  title: string;
  workType: string | null;
  jobType: string | null;
  description: string | null;
  salary: JobSalary | null;
  positions: number | null;
  minExperience: number | null;
  maxExperience: number | null;
  experienceLevelCode: string | null;
  experienceLevel: Lookup | null;
  skillCodes: string[] | null;
  skills: Lookup[] | null;
  benefitCodes: string[] | null;
  benefits: Lookup[] | null;
  jobPositionCode: string | null;
  jobPosition: Lookup | null;
  showContactInformation: boolean;
  activeDate: string | null;
  expireDate: string | null;
  status: string;
  createdAt: string | null;
  lastModifiedAt: string | null;

  /* ---------- Gói dịch vụ ---------- */

  /**
   * Tin đã được đẩy nổi bật. ĐI CÙNG `featuredUntil`: cờ này có thể còn bật
   * trong khi hạn đã qua, nên đừng đọc nó một mình — dùng JobText.isFeatured.
   */
  featured?: boolean;
  featuredUntil?: string | null;

  /**
   * Thứ hạng backend dùng để xếp danh sách: tin nổi bật mang 2, tin thường
   * mang 0. Chỉ để đọc, không gửi lên.
   */
  listingPriority?: number;
}

/** Cách xếp kết quả của posts/search. DEFAULT (tin của gói cao trước) thì không gửi. */
export type JobSort = 'NEWEST' | 'EXPIRING_SOON';

/** Kiểu lương của tin; trùng enum SalaryMode của backend. */
export type JobSalaryMode = 'NEGOTIABLE' | 'RANGE' | 'FIXED';

/**
 * Bộ lọc gửi lên posts/search. Trường nào không lọc thì để null hoặc bỏ hẳn —
 * JobService gọt mọi trường rỗng trước khi gửi.
 */
export interface JobFilter {
  page: number;
  size: number;
  keyword: string;
  jobPositionCode: string | null;
  experienceLevelCode: string | null;
  workType: string | null;
  jobType: string | null;
  /** Mã nhóm ngành lấy ở home/categories; rộng hơn jobPositionCode một bậc. */
  categoryCode: string | null;
  provinceCode: number | null;
  skillCode: string | null;

  /** Phường/xã trong tỉnh đang chọn; chỉ có nghĩa khi đã chọn tỉnh. */
  wardCode?: number | null;
  /**
   * Chọn nhiều kỹ năng / quyền lợi: tin khớp MỘT trong số đó là được. Backend
   * gộp skillCodes với skillCode đơn lẻ (từ khoá nóng ở trang chủ).
   */
  skillCodes?: string[] | null;
  benefitCodes?: string[] | null;
  /** Khoảng lương mong muốn; tin có lương giao với khoảng này là khớp. */
  salaryMin?: number | null;
  salaryMax?: number | null;
  currency?: string | null;
  salaryMode?: JobSalaryMode | null;
  /** Có khoảng lương mà vẫn giữ tin "thoả thuận". */
  includeNegotiable?: boolean | null;
  /** Số năm kinh nghiệm của ứng viên; tin có khoảng yêu cầu chứa nó là khớp. */
  experienceYears?: number | null;
  postedWithinDays?: number | null;
  featuredOnly?: boolean | null;
  sort?: JobSort | null;
}
