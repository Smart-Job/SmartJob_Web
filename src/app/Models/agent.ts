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

  /**
   * Mẫu CV người dùng vừa chọn — lấy từ `revisionId` của mẫu, KHÔNG phải `id`.
   *
   * Gửi ĐÚNG MỘT LẦN, ngay lượt chọn mẫu. Mỗi lượt mang giá trị này có thể tạo
   * thêm một CV nữa, nên nó không bao giờ được là trạng thái dính trong
   * component — truyền thẳng vào lượt gửi rồi thôi.
   *
   * Lượt có giá trị này thì trợ lý CHỈ tạo CV, không tìm việc.
   */
  templateRevisionId?: number;
}

/**
 * Việc backend bảo FE làm tiếp sau một lượt chat.
 *
 * `SELECT_RESUME_TEMPLATE` — mời người dùng chọn mẫu; CHƯA có CV nào.
 * `RESUME_CREATED` — CV đã lưu xong, mở được ở /cv/edit/{resumeId}.
 *
 * KHÔNG được lưu: hai lệnh đọc lại đoạn chat cũ không trả trường này, nên
 * tải lại trang là mất danh sách mẫu lẫn nút mở CV.
 */
export type AgentAction =
  | {type: 'SELECT_RESUME_TEMPLATE'}
  | {type: 'RESUME_CREATED'; resumeId: number; resumeTitle: string};

export interface AgentChatResponse {
  /** Câu trả lời dạng Markdown: in đậm, danh sách. */
  reply: string;
  /** Mã cuộc trò chuyện backend vừa lưu; null khi hỏi với tư cách khách. */
  conversationId: number | null;
  resumeId: number | null;
  /** Việc backend đã dùng để trả lời; cùng dạng với khối nổi bật ở trang chủ. */
  jobs: HomeJob[];

  /**
   * Việc FE phải làm tiếp, hoặc null.
   *
   * CHỈ dựa vào trường này để biết CV đã được tạo hay chưa — đừng đọc nội dung
   * `reply`. Lượt tạo CV hỏng vẫn trả HTTP 200 với `action: null` và một câu
   * giải thích trong `reply`.
   */
  action: AgentAction | null;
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

  /**
   * Nội dung đã dựng sẵn thành HTML, chỉ cho lượt của trợ lý.
   *
   * Dựng MỘT LẦN lúc tạo lượt. Để template gọi hàm dựng là Angular chạy lại nó
   * ở mọi vòng change detection, cho MỌI lượt đang hiện — hội thoại càng dài
   * thì mỗi cú gõ phím càng tốn, và đó chính là cái lag tăng dần.
   *
   * Không gửi lên backend, và bị loại khi lưu vào máy.
   */
  html?: string;

  /**
   * CV trợ lý vừa tạo ở lượt này. Giữ trong lượt chứ không giữ một biến riêng
   * ngoài màn: tạo hai CV trong một đoạn chat thì mỗi lượt phải còn nút của
   * chính nó, không phải chỉ cái cuối.
   */
  resume?: {id: number; title: string};
}
