// Kiểu dữ liệu của chat tuyển dụng giữa ứng viên và nhà tuyển dụng.
//
// Bám đúng ChatModels bên backend (org.backend.chat). Mọi API trả HTTP 200 và
// phần nghiệp vụ nằm trong response.data.

export interface ChatMessage {
  id: number;
  conversationId: number;
  /** Số thứ tự trong hội thoại, tăng dần từ 1. Dùng để sắp xếp và tải bù. */
  sequence: number;
  senderId: number;
  /** UUID do FE tạo, backend dùng làm khoá chống gửi trùng. */
  clientMessageId: string;
  content: string;
  /** UTC ISO-8601. */
  createdAt: string;
}

export interface ChatConversation {
  id: number;
  companyId: number;
  companyName: string | null;
  sourceApplicationId: number;
  peerId: number;
  peerName: string | null;
  peerRole: 'EMPLOYER' | 'JOB_SEEKER' | string;
  peerAvatarFileId: number | null;
  peerOnline: boolean;
  lastSequence: number;
  myReadSequence: number;
  peerReadSequence: number;
  unreadCount: number;
  /** Hội thoại mới mở chưa có tin: null hoặc vắng hẳn. */
  lastMessage?: ChatMessage | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatInbox {
  items: ChatConversation[];
  page: number;
  size: number;
  totalItems: number;
  unreadMessages: number;
  unreadConversations: number;
}

export interface ChatMessagePage {
  /** Luôn theo thứ tự cũ đến mới. */
  items: ChatMessage[];
  hasMore: boolean;
  nextBeforeSequence: number | null;
  nextAfterSequence: number | null;
}

export interface ChatReadReceipt {
  conversationId: number;
  readerId: number;
  throughSequence: number;
  /** Số chưa đọc CỦA readerId, không phải của người nhận sự kiện. */
  unreadCount: number;
}

/** Khung server gửi xuống qua WebSocket: luôn là {type, data}. */
export interface ChatFrame {
  type: 'ready' | 'message.created' | 'conversation.updated' | 'conversation.read'
    | 'presence.changed' | 'pong' | 'error' | string;
  data: unknown;
}

/**
 * Trạng thái của một bong bóng tin trên màn.
 *   sent      — đã lưu ở backend (có id và sequence thật).
 *   pending   — đang gửi.
 *   failed    — hết giờ / mất mạng / lỗi máy chủ: thử lại bằng CÙNG UUID.
 *   rejected  — backend từ chối hẳn (400/403/404/409): không tự gửi lại.
 */
export type ChatBubbleStatus = 'sent' | 'pending' | 'failed' | 'rejected';

export interface ChatBubble extends ChatMessage {
  status: ChatBubbleStatus;
  /** Khoá ổn định cho trackBy: id khi đã lưu, clientMessageId khi chưa. */
  key: string;
  /** Lỗi đọc được, khi status là rejected. */
  error?: string;
  /** Thứ tự tạo trên máy, để xếp các tin chưa lưu sau tin đã lưu. */
  localOrder?: number;
}

export interface ChatThread {
  messages: ChatBubble[];
  /** idle: chưa tải; loading: lần đầu; ready; error: lần đầu hỏng và chưa có gì. */
  state: 'idle' | 'loading' | 'ready' | 'error';
  /** Còn tin cũ hơn để tải khi cuộn lên. */
  hasMoreBefore: boolean;
  nextBeforeSequence: number | null;
  loadingOlder: boolean;
  olderError: boolean;
  /**
   * Sequence lớn nhất mà từ 1 (hoặc từ trang đầu đã tải) tới đó không thiếu
   * tin nào. Chỉ tiến khi đã lấy đủ khoảng giữa — tin WebSocket tới xa hơn
   * không được kéo con trỏ này nhảy qua chỗ hổng.
   */
  synced: number;
  /** Tải bù hỏng: hiện thanh báo lỗi và nút thử lại, giữ nguyên lịch sử. */
  syncError: boolean;
}

export type ChatConnectionState = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'stopped';

/** Lý do dừng hẳn, để màn hình nói thật thay vì cứ quay vòng. */
export type ChatStopReason = 'auth' | 'account' | 'tooMany' | 'session' | null;
