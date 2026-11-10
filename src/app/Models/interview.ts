// Mô hình lịch phỏng vấn theo API interviews của backend, phần ứng viên nhìn thấy.
//
// Buổi phỏng vấn do nhà tuyển dụng tạo và treo vào một đơn ứng tuyển; ứng viên
// chỉ phản ứng. Khác đơn ứng tuyển, ở đây không có version — không có khoá
// chống hai tab cùng sửa, nên mỗi lệnh ghi hỏng đều phải đọc lại buổi.

/** Bảy trạng thái của một buổi, theo đúng enum của backend. */
export type InterviewStatus =
  | 'SCHEDULED'
  | 'CONFIRMED'
  | 'RESCHEDULE_REQUESTED'
  | 'DECLINED'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'NO_SHOW';

/** Dải lọc theo trạng thái, xếp theo đường đi thường gặp. */
export const INTERVIEW_STATES: InterviewStatus[] = [
  'SCHEDULED',
  'CONFIRMED',
  'RESCHEDULE_REQUESTED',
  'COMPLETED',
  'DECLINED',
  'CANCELLED',
  'NO_SHOW'
];

export type InterviewType = 'ONSITE' | 'ONLINE';

export interface InterviewPost {
  id: number;
  title: string;
}

export interface InterviewCompany {
  id: number;
  name: string;
  tradeName: string | null;
  logoUrl: string | null;
  verificationStatus: string;
}

export interface InterviewProvince {
  code: number;
  name: string;
  nameEn: string | null;
  divisionType: string | null;
}

export interface InterviewWard extends InterviewProvince {
  provinceCode: number;
}

/** Nơi phỏng vấn trực tiếp. Buổi trực tuyến không có khối này. */
export interface InterviewAddress {
  id: number;
  detailAddress: string | null;
  longitude: number | null;
  latitude: number | null;
  ward: InterviewWard | null;
  province: InterviewProvince | null;
}

/**
 * Một lần ứng viên xin đổi giờ. Đây là thực thể riêng có vòng đời riêng:
 * PENDING chờ trả lời, ACCEPTED là nhà tuyển dụng đã chọn một giờ trong
 * proposedTimes, REJECTED là họ từ chối, WITHDRAWN là ứng viên tự rút, còn
 * CLOSED là không ai trả lời mà buổi phỏng vấn đã khép lại.
 */
export interface RescheduleRequest {
  id: number;
  proposedTimes: string[];
  reason: string | null;
  originalScheduledAt: string | null;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN' | 'CLOSED';
  selectedTime: string | null;
  responseNote: string | null;
  createdAt: string;
  respondedAt: string | null;
}

/** Một mốc trong cuộc gọi, do máy chủ phòng họp ghi lại. */
export interface CallEvent {
  type: 'SESSION_STARTED' | 'SESSION_ENDED' | 'PARTICIPANT_JOINED' | 'PARTICIPANT_LEFT';
  participant: 'CANDIDATE' | 'EMPLOYER' | 'SYSTEM' | null;
  reason: string | null;
  occurredAt: string;
}

/**
 * Nhận xét sau buổi phỏng vấn. Chỉ được vẽ ra khi shareResultWithCandidate
 * bật — backend hẳn đã lọc sẵn, nhưng điểm số của một người là thứ không được
 * phép lọt ra vì một lần backend sơ ý, nên giao diện kiểm lại lần nữa.
 */
export interface InterviewFeedback {
  id: number;
  interviewId: number;
  technicalScore: number | null;
  communicationScore: number | null;
  englishScore: number | null;
  comment: string | null;
  result: 'PASS' | 'FAIL' | null;
  nextStep: 'NEXT_ROUND' | 'OFFER' | 'REJECT' | 'DECIDE_LATER' | null;
  shareResultWithCandidate: boolean;
  authorName: string | null;
  createdAt: string;
  applicationUpdated: boolean;
  applicationStatus: string | null;
  nextRoundNo: number | null;
}

/**
 * Một buổi phỏng vấn. interviews/search và interviews/{id} trả cùng kiểu này,
 * và sáu trong bảy lệnh của ứng viên cũng trả về chính nó sau khi đổi — nên
 * làm xong một việc là có ngay bản mới, không cần gọi lại.
 *
 * serverTime là giờ của máy chủ ngay lúc trả lời. Mọi so sánh thời gian phải
 * quy về nó: máy người dùng lệch mười phút là chuyện thường, mà cửa vào phòng
 * chỉ mở trong một khoảng hẹp.
 */
export interface Interview {
  id: number;
  applicationId: number;
  /**
   * Đợt tuyển của tin mà đơn thuộc về ("Đợt 2"), đánh số từ 1. KHÁC roundNo:
   * roundNo là vòng phỏng vấn của hồ sơ. Vắng với dữ liệu cũ; không bao giờ
   * suy đợt từ ngày phỏng vấn.
   */
  recruitmentRound?: number;
  /** Vòng phỏng vấn thứ mấy của hồ sơ này, không phải đợt tuyển. */
  roundNo: number;
  roundTitle: string | null;
  type: InterviewType;
  status: InterviewStatus;

  scheduledAt: string;
  durationMinutes: number;
  endsAt: string | null;

  address: InterviewAddress | null;
  contactInfo: string | null;
  noteForCandidate: string | null;

  confirmedAt: string | null;
  declineReason: string | null;
  /** Ứng viên đã nhận lời rồi mới rút, backend ghi lại riêng chuyện đó. */
  declinedAfterConfirm: boolean;
  cancelledBy: 'CANDIDATE' | 'EMPLOYER' | 'SYSTEM' | null;
  cancelReason: string | null;
  endedAt: string | null;
  createdAt: string;

  post: InterviewPost | null;
  company: InterviewCompany | null;

  /** Cửa vào phòng trực tuyến; backend tự tính, không suy từ giờ hẹn. */
  canJoin: boolean;
  joinOpensAt: string | null;
  joinClosesAt: string | null;
  serverTime: string;

  pendingRescheduleRequest: RescheduleRequest | null;
  rescheduleRequests: RescheduleRequest[] | null;
  /** Số lần xin đổi giờ còn lại. Hết lượt thì không gửi được nữa. */
  rescheduleRequestsLeft: number | null;
  /** Buổi này đang chờ ứng viên làm gì đó. Backend tự tính. */
  needsAction: boolean;

  candidateJoinedAt: string | null;
  callStartedAt: string | null;
  callEndedAt: string | null;
  callDurationSeconds: number | null;
  candidateAttendedSeconds: number | null;
  bothAttendedSeconds: number | null;
  callEvents: CallEvent[] | null;

  feedback: InterviewFeedback | null;
}

/** Bộ lọc gửi lên interviews/search. Trường nào không lọc thì để null. */
export interface InterviewFilter {
  page: number;
  size: number;
  keyword: string;
  statuses: InterviewStatus[] | null;
  needsAction: boolean | null;
  upcoming: boolean | null;
  applicationId: number | null;
  /** Khoảng giờ hẹn (scheduledAt), dạng Instant ISO. */
  from?: string | null;
  to?: string | null;
}

/**
 * Giấy vào phòng, do interviews/{id}/join cấp. Chỉ sống trong một khoảnh khắc:
 * token gắn với một phòng và hết hạn, nên lấy xong là đi ngay chứ không cất.
 */
export interface JoinRoom {
  roomId: string;
  token: string;
  participantId: string | null;
  displayName: string | null;
  joinClosesAt: string | null;
  serverTime: string | null;
}
