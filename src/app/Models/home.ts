// Mô hình dữ liệu trang chủ theo API home của backend.
//
// Ba lệnh GET /home, /home/categories và /home/featured-jobs đều công khai,
// không cần đăng nhập. Riêng /home/featured-jobs có nhận thêm resumeId để chấm
// điểm phù hợp theo CV; lúc đó phải gửi token của chính chủ CV.

import {Job} from './job';

/** Bốn con số ở dải dưới ô tìm kiếm. */
export interface HomeStats {
  openJobCount: number;
  openPositionCount: number;
  hiringCompanyCount: number;
  candidateProfileCount: number;
}

/**
 * Từ khoá được tìm nhiều. type quyết định lọc theo đâu: SKILL thì lọc kỹ năng,
 * JOB_POSITION thì lọc vị trí — hai bộ lọc khác nhau của posts/search.
 */
export interface HomeKeyword {
  type: 'SKILL' | 'JOB_POSITION';
  code: string;
  name: string;
  jobCount: number;
}

/**
 * Nhóm ngành. jobPositionCodes là các mã vị trí thuộc nhóm, backend dùng để
 * đếm; muốn lọc theo nhóm thì gửi code vào categoryCode chứ không gửi mảng này.
 */
export interface HomeCategory {
  code: string;
  name: string;
  jobCount: number;
  jobPositionCodes: string[];
}

export interface HomeData {
  stats: HomeStats;
  popularKeywords: HomeKeyword[];
  topCategories: HomeCategory[];
}

/** Một tin ở khối việc nổi bật, kèm kết quả so khớp với CV. */
export interface HomeJob {
  job: Job;
  featured: boolean;
  urgentHiring: boolean;
  /** Điểm phù hợp 0–100; null khi không chấm theo CV. */
  matchScore: number | null;
  matchedSkills: string[];
}

/**
 * personalized cho biết danh sách có được chấm theo CV hay không. Bằng false
 * nghĩa là backend trả danh sách chung — lúc đó matchScore rỗng và không được
 * nói với người dùng rằng đây là việc hợp với hồ sơ của họ.
 */
export interface HomeFeaturedJobs {
  personalized: boolean;
  resumeId: number | null;
  resumeTitle: string | null;
  jobs: HomeJob[];
}
