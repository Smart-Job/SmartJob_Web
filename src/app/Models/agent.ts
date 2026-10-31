// Mô hình trợ lý tìm việc theo nhóm lệnh /agent.
//
// Lệnh chat công khai, không cần token. Nhưng CÓ TOKEN thì backend tự lưu lại
// cuộc trò chuyện: nó trả về conversationId, gửi lại mã đó ở lượt sau là
// backend tự nạp lịch sử của chính nó, FE không phải gửi kèm gì nữa. Khách
// vãng lai thì ngược lại — backend không lưu gì, mạch chuyện nằm trọn ở
// trường history do FE dựng.
//
// Ba lệnh còn lại (conversations/latest, conversations/search,
// conversations/{id}) đều BẮT BUỘC token, và chỉ trả về đồ của chính người gọi.

import {HomeJob} from './home';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AgentChatRequest {
  message: string;
  resumeId: number | null;
  /**
   * Cuộc trò chuyện đang tiếp. Chỉ gửi khi đã đăng nhập: gửi mã này mà không
   * kèm token thì backend trả 401, kể cả khi câu hỏi vốn công khai.
   */
  conversationId: number | null;
  /** Chỉ dùng khi chưa có conversationId; có rồi thì backend tự nạp lịch sử. */
  history: ChatMessage[];
}

export interface AgentChatResponse {
  /** Câu trả lời dạng Markdown: in đậm, danh sách. */
  reply: string;
  /** Mã cuộc trò chuyện backend vừa lưu; null khi hỏi với tư cách khách. */
  conversationId: number | null;
  resumeId: number | null;
  /** Việc backend đã dùng để trả lời; cùng dạng với khối nổi bật ở trang chủ. */
  jobs: HomeJob[];
}

/** Một dòng trong danh sách đoạn chat cũ. Tiêu đề do backend tự đặt. */
export interface Conversation {
  id: number;
  title: string;
  lastMessageAt: string;
  createdAt: string;
}

export interface ConversationMessage {
  id: number;
  /** Khai báo là chuỗi tự do chứ không phải hai giá trị cố định, nên phải lọc. */
  role: string;
  content: string;
  resumeId: number | null;
  /** Backend lưu nguyên khối JSON, nên có thể thiếu, null, hoặc không phải mảng. */
  jobs: HomeJob[] | null;
  createdAt: string;
}

export interface ConversationDetail extends Conversation {
  /** Toàn bộ tin nhắn, cũ nhất trước. */
  messages: ConversationMessage[];
}

/**
 * Một lượt hiện trên màn. Khác ChatMessage ở chỗ nó mang theo cả việc làm và
 * cờ hỏng — hai thứ chỉ để hiển thị, không bao giờ gửi lên backend.
 */
export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
  jobs: HomeJob[];
  /** Lượt trả lời hỏng: hiện lời báo lỗi kèm chỗ hỏi lại. */
  failed: boolean;
}
