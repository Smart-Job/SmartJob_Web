// Mô hình trợ lý tìm việc theo API POST /agent/chat.
//
// Lệnh công khai, không cần token. Riêng khi đính kèm CV (gửi resumeId) thì
// bắt buộc đăng nhập và CV phải của chính người gọi, nếu không backend trả 401
// hoặc 404. Backend KHÔNG lưu hội thoại: lịch sử do FE giữ và gửi kèm mỗi lượt.

import {HomeJob} from './home';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AgentChatRequest {
  message: string;
  resumeId: number | null;
  history: ChatMessage[];
}

export interface AgentChatResponse {
  /** Câu trả lời dạng Markdown: in đậm, danh sách. */
  reply: string;
  resumeId: number | null;
  /** Việc backend đã dùng để trả lời; cùng dạng với khối nổi bật ở trang chủ. */
  jobs: HomeJob[];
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
