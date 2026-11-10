// Đánh giá CV bằng AI của một đơn ứng tuyển, phía ứng viên.
//
// Backend chấm bản CV ĐÃ NỘP theo tin tuyển dụng, sau khi nộp hoặc đổi CV. Kết
// quả là của riêng việc chấm, độc lập với trạng thái tuyển dụng của đơn: đơn
// FAILED vẫn là một đơn hợp lệ, và điểm chỉ để tham khảo.
//
// Ở đây chỉ có hàm thuần và một bộ hẹn giờ tải lại, để hai màn (danh sách và
// chi tiết) dùng chung và kiểm thử được mà không cần dựng thành phần.

import {Observable, Subscription} from 'rxjs';

import {AiAssessment, AiStatus, CvReview} from '../Models/application';
import {ResumeContent, ResumeSectionDefinition} from '../Models/resume';

/** Năm trạng thái hiển thị: bốn của backend cộng "chưa có lượt chấm nào". */
export type AiView = 'NONE' | AiStatus;

const KNOWN: AiStatus[] = ['PENDING', 'COMPLETED', 'UNAVAILABLE', 'FAILED'];

/**
 * Trạng thái để hiển thị. Mọi trường của aiAssessment đều có thể vắng, nên
 * xét status trước tiên; status lạ (backend thêm trạng thái mới) thì coi như
 * tạm chưa có, chứ không đoán là đang chấm và đi polling mãi.
 */
export function aiView(assessment: AiAssessment | null | undefined): AiView {
  const status = assessment?.status;
  if (!status) {
    return 'NONE';
  }
  return KNOWN.includes(status) ? status : 'UNAVAILABLE';
}

/** Khoá i18n của nhãn trạng thái chấm. */
export function aiStateKey(assessment: AiAssessment | null | undefined): string {
  return 'apps.ai.state.' + aiView(assessment);
}

export function isAiPending(assessment: AiAssessment | null | undefined): boolean {
  return assessment?.status === 'PENDING';
}

/** Điểm để hiện, chỉ khi đã chấm xong và thật sự có điểm. */
export function aiScore(assessment: AiAssessment | null | undefined): number | null {
  if (assessment?.status !== 'COMPLETED') {
    return null;
  }
  const score = assessment.score;
  return typeof score === 'number' && Number.isFinite(score) ? score : null;
}

/** Nhận xét tổng quan, chỉ khi đã chấm xong. */
export function aiNote(assessment: AiAssessment | null | undefined): string {
  return assessment?.status === 'COMPLETED' ? (assessment.note ?? '').trim() : '';
}

// ---------- Nhận xét từng mục ----------

export interface ReviewGroup {
  section: string;
  reviews: CvReview[];
}

/**
 * Gom nhận xét theo section, giữ đúng thứ tự backend trả (mục nào xuất hiện
 * trước thì nhóm đó đứng trước). Không tự xếp lại theo key: key là chỉ số
 * mảng của snapshot, không phải thứ tự đọc.
 */
export function groupReviews(reviews: CvReview[] | null | undefined): ReviewGroup[] {
  const groups: ReviewGroup[] = [];
  const bySection = new Map<string, ReviewGroup>();
  for (const review of reviews ?? []) {
    if (!review) {
      continue;
    }
    const section = (review.section ?? '').trim() || 'OTHER';
    let group = bySection.get(section);
    if (!group) {
      group = {section: section, reviews: []};
      bySection.set(section, group);
      groups.push(group);
    }
    group.reviews.push(review);
  }
  return groups;
}

/** Các section có tên riêng trong i18n (apps.ai.section.*). */
export const KNOWN_SECTIONS: string[] = [
  'PROFILE', 'SKILL', 'EXPERIENCE', 'EDUCATION', 'PROJECT', 'CERTIFICATE', 'LANGUAGE', 'LINK',
  'ACTIVITY', 'AWARD', 'INTEREST', 'REFERENCE', 'OTHER'
];

/**
 * Tên đọc được của một section. Thứ tự: tên trong i18n, rồi tên mẫu CV đặt cho
 * nhóm bổ sung (sectionDefinitions của snapshot), cuối cùng là chính mã đó.
 */
export function sectionName(section: string, translated: (key: string) => string,
                            definitions: ResumeSectionDefinition[] | null | undefined,
                            english: boolean): string {
  if (KNOWN_SECTIONS.includes(section)) {
    const key = 'apps.ai.section.' + section;
    const text = translated(key);
    if (text && text !== key) {
      return text;
    }
  }
  const definition = (definitions ?? []).find(row => row?.code === section);
  const name = english ? (definition?.nameEn || definition?.name) : (definition?.name || definition?.nameEn);
  return name || section;
}

const CLIP = 90;

function clip(text: string | null | undefined): string {
  const value = (text ?? '').replace(/\s+/g, ' ').trim();
  return value.length > CLIP ? value.slice(0, CLIP - 1).trimEnd() + '…' : value;
}

function join(...parts: (string | null | undefined)[]): string {
  return clip(parts.map(part => (part ?? '').trim()).filter(Boolean).join(' · '));
}

function index(text: string | undefined): number {
  return text !== undefined && /^\d+$/.test(text) ? Number(text) : -1;
}

/**
 * Mục trong CV ĐÃ NỘP mà một nhận xét nói tới, đọc theo key:
 *
 *   profile:headline → profile.headline     skills:0 → skills[0]
 *   sectionItems:0:1 → sectionItems[0].items[1]
 *
 * Phải là snapshot của GET /applications/{id}/resume — bản AI đã chấm — chứ
 * không phải CV hiện tại trong tài khoản, vốn có thể đã sửa sau khi nộp. Không
 * tìm thấy (key lạ, chỉ số vượt mảng) thì trả chuỗi rỗng, không đoán.
 */
export function reviewTarget(snapshot: ResumeContent | null | undefined, key: string | null | undefined): string {
  if (!snapshot || !key) {
    return '';
  }
  const [list, first, second] = key.split(':');
  if (list === 'profile') {
    if (first !== 'headline' && first !== 'summary') {
      return '';
    }
    return clip(snapshot.profile?.[first]);
  }
  const at = index(first);
  if (at < 0) {
    return '';
  }
  switch (list) {
    case 'skills':
      return clip(snapshot.skills?.[at]?.name);
    case 'experiences': {
      const row = snapshot.experiences?.[at];
      return row ? join(row.position, row.companyName) : '';
    }
    case 'educations': {
      const row = snapshot.educations?.[at];
      return row ? join(row.degreeName || row.major, row.schoolName) : '';
    }
    case 'projects':
      return clip(snapshot.projects?.[at]?.name);
    case 'certificates': {
      const row = snapshot.certificates?.[at];
      return row ? join(row.name, row.issuer) : '';
    }
    case 'languages':
      return clip(snapshot.languages?.[at]?.languageName);
    case 'links': {
      const row = snapshot.links?.[at];
      return row ? clip(row.label || row.url) : '';
    }
    case 'sectionItems': {
      const item = snapshot.sectionItems?.[at]?.items?.[index(second)];
      return item ? join(item.title, item.subtitle) : '';
    }
    default:
      return '';
  }
}

// ---------- Tải lại khi đang chấm ----------

export interface PollOptions {
  /** Nhịp đầu, ms. */
  base: number;
  /** Nhịp chậm nhất, ms. */
  max: number;
  /** Bao nhiêu lượt đầu giữ nguyên nhịp base trước khi giãn dần. */
  steady: number;
}

export const AI_POLL: PollOptions = {base: 8000, max: 30000, steady: 3};

/**
 * Tải lại khi còn đơn đang chấm (PENDING).
 *
 * Không có SSE cho kết quả chấm, nên chỉ còn cách hỏi lại. Quy tắc:
 * - Mỗi lần có dữ liệu mới (từ bất kỳ đâu) thì gọi watch(còn PENDING không).
 *   Hết PENDING là dừng hẳn và quên số lượt.
 * - Không bao giờ có hai lượt chồng nhau: đang chờ hẹn giờ hay đang bay một
 *   lượt thì watch không đặt thêm; lượt đang bay về rồi mới hẹn lượt sau.
 * - Không đặt trần số lượt (CV dài cần nhiều lượt AI), nhưng giãn nhịp dần:
 *   vài lượt đầu ở nhịp base, sau đó nhân 1.5 mỗi lượt tới max.
 * - stop() khi rời màn: huỷ hẹn giờ, huỷ lượt đang bay, và không nhận gì nữa.
 *
 * tick trả về Observable<boolean>: tải xong thì phát "còn PENDING không".
 * Lỗi mạng thì coi như vẫn còn đang chấm và thử lại ở nhịp giãn.
 */
export class PendingPoller {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private flight: Subscription | null = null;
  private tries = 0;
  private stopped = false;

  constructor(private tick: () => Observable<boolean>, private options: PollOptions = AI_POLL) {
  }

  /** Có lượt đang hẹn hoặc đang bay. */
  get active(): boolean {
    return !!this.timer || !!this.flight;
  }

  /** Số lượt đã chạy kể từ lần reset gần nhất. */
  get count(): number {
    return this.tries;
  }

  /** Khoảng chờ trước lượt thứ (tries + 1). */
  delay(tries: number = this.tries): number {
    const {base, max, steady} = this.options;
    if (tries < steady) {
      return base;
    }
    return Math.min(max, Math.round(base * Math.pow(1.5, tries - steady + 1)));
  }

  watch(pending: boolean): void {
    if (this.stopped) {
      return;
    }
    if (!pending) {
      this.clearTimer();
      this.tries = 0;
      return;
    }
    if (this.timer || this.flight) {
      return;
    }
    this.timer = setTimeout(() => this.fire(), this.delay());
  }

  /**
   * Bắt đầu lại từ nhịp đầu, ví dụ sau khi đổi CV hay mở đơn khác. Lượt đang
   * bay bị bỏ: câu trả lời của nó thuộc về dữ liệu cũ.
   */
  reset(): void {
    this.clearTimer();
    this.flight?.unsubscribe();
    this.flight = null;
    this.tries = 0;
  }

  stop(): void {
    this.reset();
    this.stopped = true;
  }

  private fire(): void {
    this.timer = null;
    if (this.stopped) {
      return;
    }
    this.tries++;
    let pending = true;
    let settled = false;
    const done = () => {
      if (settled) {
        return;
      }
      settled = true;
      this.flight = null;
      this.watch(pending);
    };
    const flight = this.tick().subscribe({
      next: value => pending = value,
      error: () => {
        pending = true;
        done();
      },
      complete: done
    });
    // tick đồng bộ (of(...)) thì đã xong ngay trong subscribe ở trên.
    if (!settled) {
      this.flight = flight;
    }
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
