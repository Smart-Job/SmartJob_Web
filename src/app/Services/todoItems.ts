// Gom "việc cần làm" của ứng viên cho bảng ở trang chủ, từ ba nguồn có sẵn:
// buổi phỏng vấn chờ xác nhận, lời đề nghị chờ trả lời, và đơn vừa đổi trạng
// thái.
//
// Backend chưa có một lệnh "việc của tôi" gộp sẵn, nên FE tự gộp. Tách thành
// hàm thuần để kiểm thử được luật chọn và luật xếp mà không phải dựng màn.

import {Application, ApplicationStatus} from '../Models/application';
import {Interview} from '../Models/interview';
import {offerLeft, OfferLeft} from './offerCountdown';

/** Đơn đổi trạng thái trong chừng này ngày gần đây mới tính là "vừa đổi". */
export const RECENT_DAYS = 7;
/** Số đơn "vừa đổi" tối đa: đây là lời nhắc, không phải danh sách đơn thứ hai. */
export const RECENT_LIMIT = 3;

export type TodoKind = 'offer' | 'interview' | 'changed';

export interface TodoItem {
  kind: TodoKind;
  /** Mã của thứ được mở: mã đơn với offer/changed, mã buổi với interview. */
  id: number;
  title: string;
  company: string;
  /** Đường dẫn tới đúng màn làm việc đó. */
  link: (string | number)[];
  /** Mốc thời gian để hiện: giờ phỏng vấn, hoặc lúc đơn đổi trạng thái. */
  at: string | null;
  /** Chỉ có ở offer: còn bao lâu để trả lời. */
  left?: OfferLeft | null;
  /** Chỉ có ở changed: trạng thái mới của đơn. */
  status?: ApplicationStatus;
}

function companyOf(company: {name: string; tradeName: string | null} | null | undefined): string {
  return company?.tradeName || company?.name || '';
}

/**
 * Xếp theo độ gấp: lời đề nghị trước (có hạn chót, quá là mất việc), rồi buổi
 * phỏng vấn gần nhất, cuối cùng là đơn vừa đổi — thứ chỉ cần đọc, không cần
 * trả lời.
 *
 * - offers: bản CHI TIẾT của các đơn OFFER (danh sách không có offer.expiresAt).
 *   Phần tử null là lệnh chi tiết hỏng, bỏ qua.
 * - interviews: kết quả tìm buổi SCHEDULED sắp tới. Buổi đang có lời xin đổi
 *   giờ chờ nhà tuyển dụng thì không phải việc của ứng viên nữa.
 * - recent: trang đầu danh sách đơn. Bỏ đơn đã nằm ở hai nhóm trên, bỏ đơn
 *   chính ứng viên vừa nộp hay vừa rút — họ không cần được nhắc việc mình vừa làm.
 */
export function buildTodo(interviews: Interview[], offers: (Application | null)[],
                          recent: Application[], now: number): TodoItem[] {
  const offerItems: TodoItem[] = offers
    .filter((row): row is Application => !!row && row.status === 'OFFER' && row.offer?.status === 'SENT')
    .map(row => ({
      kind: 'offer' as TodoKind,
      id: row.id,
      title: row.postTitle,
      company: companyOf(row.company),
      link: ['/applications', row.id],
      at: row.offer?.expiresAt ?? null,
      left: offerLeft(row.offer?.expiresAt, now, !!row.offer?.expired)
    }))
    .sort((a, b) => (Date.parse(a.at ?? '') || Infinity) - (Date.parse(b.at ?? '') || Infinity));

  const interviewItems: TodoItem[] = interviews
    .filter(row => row.status === 'SCHEDULED' && row.pendingRescheduleRequest?.status !== 'PENDING')
    .map(row => ({
      kind: 'interview' as TodoKind,
      id: row.id,
      title: row.post?.title || row.roundTitle || '',
      company: companyOf(row.company),
      link: ['/interviews', row.id],
      at: row.scheduledAt
    }));

  const taken = new Set<number>([
    ...offerItems.map(item => item.id),
    ...interviews.map(row => row.applicationId)
  ]);
  const since = now - RECENT_DAYS * 24 * 60 * 60 * 1000;
  const changedItems: TodoItem[] = recent
    .filter(row => row.status !== 'APPLIED' && row.status !== 'WITHDRAWN' && !taken.has(row.id))
    .filter(row => {
      const at = Date.parse(row.statusChangedAt ?? '');
      return !Number.isNaN(at) && at >= since && at <= now + 60000;
    })
    .sort((a, b) => Date.parse(b.statusChangedAt ?? '') - Date.parse(a.statusChangedAt ?? ''))
    .slice(0, RECENT_LIMIT)
    .map(row => ({
      kind: 'changed' as TodoKind,
      id: row.id,
      title: row.postTitle,
      company: companyOf(row.company),
      link: ['/applications', row.id],
      at: row.statusChangedAt,
      status: row.status
    }));

  return [...offerItems, ...interviewItems, ...changedItems];
}
