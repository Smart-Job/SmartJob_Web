// Mô hình ứng tuyển theo API applications của backend.

import {ResumeSummary} from './resume';

/**
 * Backend trả về trước khi cho ứng tuyển: được nộp hay không, nếu không thì vì
 * lý do gì, kèm luôn danh sách CV chọn được và thông tin liên hệ điền sẵn.
 */
export interface ApplyEligibility {
  canApply: boolean;
  /** POST_NOT_OPEN | ALREADY_APPLIED | ALREADY_HIRED | REAPPLY_COOLDOWN | NO_READY_RESUME */
  reason: string | null;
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
  /** SUBMITTED | STATUS_CHANGED | RESUME_CHANGED | WITHDRAWN */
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
}

/** Bộ lọc gửi lên applications/search. Trường nào không lọc thì để null. */
export interface ApplicationFilter {
  page: number;
  size: number;
  keyword: string;
  statuses: ApplicationStatus[] | null;
}
