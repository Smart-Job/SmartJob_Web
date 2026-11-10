// Mô hình ứng tuyển theo API applications của backend.

import {ResumeSummary} from './resume';

/**
 * Backend trả về trước khi cho ứng tuyển: được nộp hay không, nếu không thì vì
 * lý do gì, kèm luôn danh sách CV chọn được và thông tin liên hệ điền sẵn.
 */
export interface ApplyEligibility {
  canApply: boolean;
  /**
   * POST_NOT_OPEN | POSITIONS_FILLED | ALREADY_APPLIED | ALREADY_HIRED
   * | REAPPLY_COOLDOWN | NO_READY_RESUME
   */
  reason: string | null;
  /** Đợt tuyển hiện tại của tin. Chỉ để hiển thị, lúc nộp không gửi số này. */
  recruitmentRound?: number;
  /** Chỉ xét đơn của ĐỢT HIỆN TẠI; đơn đợt trước không tính. */
  existingApplicationId: number | null;
  reapplyAvailableAt: string | null;
  resumes: ResumeSummary[] | null;
  fullName: string | null;
  email: string | null;
  phone: string | null;
}

/**
 * Thân yêu cầu nộp hồ sơ. resumeSource hiện chỉ nhận BUILDER — CV tạo trên web;
 * gửi UPLOAD thì backend từ chối, nên CV tải lên từ tệp chưa nộp được.
 */
export interface SubmitApplication {
  resumeSource: 'BUILDER';
  resumeId: number;
  fullName: string;
  email: string;
  phone: string;
  coverLetter: string;
}

/** Bảy trạng thái của một đơn, theo đúng enum của backend. */
export type ApplicationStatus =
  | 'APPLIED'
  | 'REVIEWING'
  | 'INTERVIEW'
  | 'OFFER'
  | 'HIRED'
  | 'REJECTED'
  | 'WITHDRAWN';

/**
 * Đường đi bình thường của một đơn. REJECTED và WITHDRAWN không nằm trong đây
 * vì chúng là điểm dừng rẽ ngang, không phải một bước tiến.
 */
export const STATUS_TRACK: ApplicationStatus[] = ['APPLIED', 'REVIEWING', 'INTERVIEW', 'OFFER', 'HIRED'];

/**
 * Trạng thái một lời đề nghị làm việc.
 *
 * CANCELLED là khi đơn rời OFFER trước lúc ứng viên trả lời — nhà tuyển dụng
 * từ chối đơn, hoặc chính ứng viên rút hồ sơ.
 */
export type OfferStatus = 'SENT' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';

/**
 * Nội dung lời đề nghị làm việc. Chỉ có ở API chi tiết đơn, không có ở danh sách.
 *
 * Trường null không được backend trả về, nên tất cả để tuỳ chọn trừ những thứ
 * luôn có khi offer tồn tại.
 */
export interface ApplicationOffer {
  id: number;
  position: string;
  /** VND / tháng (gross). Số thô, FE tự định dạng. */
  salary: number;
  /** yyyy-MM-dd, KHÔNG có giờ và múi giờ — đừng đẩy qua new Date() rồi lấy giờ. */
  startDate: string;
  note?: string;
  /** ISO-8601 UTC. Hạn ứng viên phải trả lời. */
  expiresAt: string;
  status: OfferStatus;
  /**
   * true khi status = SENT và đã quá expiresAt. Hết hạn thì ứng viên KHÔNG
   * chấp nhận được nữa, nhưng vẫn từ chối được; nhà tuyển dụng gửi lại hạn mới.
   */
  expired: boolean;
  sentAt?: string;
  respondedAt?: string;
  declineReason?: string;
  /** Số bản của offer. Gửi lại trong offerVersion khi chấp nhận / từ chối. */
  version: number;
}

export interface ApplicationCompany {
  id: number;
  name: string;
  tradeName: string | null;
  logoUrl: string | null;
  verificationStatus: string;
}

/** Một mốc trong lịch sử đơn. Backend chỉ trả khi lấy chi tiết. */
export interface ApplicationHistory {
  id: number;
  /** SUBMITTED | STATUS_CHANGED | RESUME_CHANGED | WITHDRAWN | OFFER_SENT */
  action: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus | null;
  /** CANDIDATE | EMPLOYER | SYSTEM */
  actorType: string | null;
  actorName: string | null;
  reasonCode: string | null;
  note: string | null;
  createdAt: string;
}

export interface InterviewSummary {
  currentRoundNo: number | null;
  completedRounds: number | null;
  openInterviewId: number | null;
  latestInterviewId: number | null;
  latestInterviewStatus: string | null;
}

/**
 * Tiến trình CHẤM CV bằng AI. Độc lập với ApplicationStatus (tiến trình tuyển
 * dụng): đơn FAILED vẫn là đơn hợp lệ, backend không từ chối hay chuyển trạng
 * thái đơn theo điểm.
 */
export type AiStatus = 'PENDING' | 'COMPLETED' | 'UNAVAILABLE' | 'FAILED';

/**
 * Nhận xét một mục của CV đã nộp. key trỏ vào snapshot của
 * GET /applications/{id}/resume (chỉ số mảng từ 0), ví dụ 'skills:0',
 * 'profile:summary', 'sectionItems:0:1'.
 *
 * section là PROFILE | SKILL | EXPERIENCE | EDUCATION | PROJECT | CERTIFICATE
 * | LANGUAGE | LINK, hoặc sectionCode của nhóm CV bổ sung.
 */
export interface CvReview {
  key: string;
  section: string;
  title: string;
  score?: number;
  strengths?: string;
  gaps?: string;
  /**
   * Gợi ý cải thiện. Kết quả chấm cũ có thể viết theo góc nhìn nhà tuyển dụng
   * ("Hỏi ứng viên…"), nên nhãn hiển thị là "Điểm cần làm rõ / Gợi ý cải thiện".
   */
  suggestion?: string;
}

/**
 * Kết quả chấm. Backend bỏ mọi trường null, nên đọc status trước rồi mới đọc
 * phần còn lại. reviews CHỈ có ở applications/{id} và chỉ khi đã chấm xong.
 */
export interface AiAssessment {
  status: AiStatus;
  score?: number;
  note?: string;
  /** ISO-8601 UTC. */
  scoredAt?: string;
  reviews?: CvReview[];
}

/**
 * Một đơn ứng tuyển. applications/search và applications/{id} trả cùng kiểu này;
 * bản chi tiết có thêm histories và previousApplications.
 *
 * version là số bản của đơn, bắt buộc phải gửi lại khi rút đơn hoặc đổi CV —
 * backend dùng nó để chặn hai tab cùng sửa một đơn.
 */
export interface Application {
  id: number;
  status: ApplicationStatus;
  appliedAt: string;
  statusChangedAt: string | null;
  viewed: boolean;
  version: number;

  postId: number;
  /**
   * Đợt tuyển của tin lúc đơn được nộp, đánh số từ 1. Cùng một tin có thể có
   * nhiều đơn ở các đợt khác nhau. Khác hẳn số vòng phỏng vấn của đơn.
   */
  recruitmentRound?: number;
  postTitle: string;
  /** DRAFT | ACTIVE | CLOSED | EXPIRED */
  postStatus: string | null;
  company: ApplicationCompany | null;

  candidateId: number;
  fullName: string;
  email: string;
  phone: string;
  resumeId: number;
  coverLetter: string | null;

  rejectionReasonCode: string | null;
  rejectionNote: string | null;
  /** Nhà tuyển dụng có cho ứng viên xem lý do từ chối hay không. */
  rejectionShared: boolean;

  withdrawReason: string | null;
  reapplyAvailableAt: string | null;

  canChangeResume: boolean;
  canWithdraw: boolean;
  positionsFilled: boolean;

  interviewSummary: InterviewSummary | null;
  previousApplications: Application[] | null;
  histories: ApplicationHistory[] | null;

  /**
   * Lời đề nghị làm việc. CHỈ có ở applications/{id} và response của các lệnh
   * ghi — applications/search không trả, nên đừng đọc nó từ một hàng danh sách.
   *
   * Vắng mặt khi nhà tuyển dụng chưa gửi nội dung đề nghị, kể cả lúc đơn đã
   * sang OFFER (đánh giá phỏng vấn nextStep = OFFER đẩy đơn đi trước, nội dung
   * tới sau).
   */
  offer?: ApplicationOffer;

  /** true khi đơn OFFER, offer đang SENT và chưa hết hạn. Chỉ ở API chi tiết. */
  canRespondOffer?: boolean;

  /**
   * Đánh giá CV bằng AI. Vắng mặt với đơn cũ chưa có lượt chấm, và có thể vắng
   * ngay trong response của lệnh nộp/đổi CV (lượt chấm được xếp sau khi lưu).
   */
  aiAssessment?: AiAssessment;
}

/** Bộ lọc gửi lên applications/search. Trường nào không lọc thì để null. */
export interface ApplicationFilter {
  page: number;
  size: number;
  keyword: string;
  statuses: ApplicationStatus[] | null;
  /**
   * Khoảng ngày nộp, dạng Instant ISO. Không gửi postId/recruitmentRound:
   * mỗi tin ứng viên chỉ có một đơn mỗi đợt nên lọc theo tin chẳng khác gì mở
   * thẳng đơn đó, còn từ khoá đã khớp tên tin. candidateId/employerId/companyId
   * thì backend tự ép theo người đăng nhập hoặc vô nghĩa với ứng viên.
   */
  appliedFrom?: string | null;
  appliedTo?: string | null;
}
