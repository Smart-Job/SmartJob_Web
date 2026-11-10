// Đánh giá CV bằng AI trên màn chi tiết đơn: điểm, nhận xét tổng quan, lúc
// chấm, và nhận xét từng mục gom theo nhóm của CV.
//
// Tờ CV đã nộp hiện trong một iframe sandbox rỗng, nên không gắn được nhận xét
// vào đúng chỗ bên trong tờ. Thay vào đó panel này đứng ngay trên tờ CV, gom
// theo section, và mỗi nhận xét ghi rõ nó nói về mục nào trong BẢN ĐÃ NỘP —
// đọc theo key từ snapshot của GET /applications/{id}/resume, không phải từ
// CV hiện tại trong tài khoản.
//
// Mọi chữ của AI đi qua nội suy; không có innerHTML nào ở đây.

import {CommonModule} from '@angular/common';
import {Component, Input, OnChanges} from '@angular/core';
import {TranslateModule, TranslateService} from '@ngx-translate/core';

import {AiAssessment, CvReview} from '../../../Models/application';
import {ResumeVersion} from '../../../Models/resume';
import {
  aiNote,
  aiScore,
  aiStateKey,
  AiView,
  aiView,
  groupReviews,
  reviewTarget,
  sectionName
} from '../../../Services/aiAssessment';
import {formatDateTime} from '../../../Services/dateFormat';

interface ReviewRow {
  review: CvReview;
  /** Mục trong CV đã nộp mà nhận xét nói tới; rỗng khi trùng tiêu đề hoặc không tìm ra. */
  target: string;
  score: number | null;
}

interface GroupRow {
  section: string;
  rows: ReviewRow[];
}

@Component({
  selector: 'app-ai-review',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './ai-review.component.html',
  styleUrl: './ai-review.component.scss'
})
export class AiReviewComponent implements OnChanges {

  @Input() assessment: AiAssessment | null | undefined = null;

  /** Snapshot CV của đơn (GET /applications/{id}/resume), để biết mỗi key trỏ vào đâu. */
  @Input() snapshot: ResumeVersion | null = null;

  view: AiView = 'NONE';
  stateKey: string = aiStateKey(null);
  score: number | null = null;
  note: string = '';
  scoredAt: string = '';
  groups: GroupRow[] = [];

  constructor(private translate: TranslateService) {
  }

  ngOnChanges(): void {
    const assessment = this.assessment;
    this.view = aiView(assessment);
    this.stateKey = aiStateKey(assessment);
    this.score = aiScore(assessment);
    this.note = aiNote(assessment);
    this.scoredAt = this.view === 'COMPLETED' ? formatDateTime(assessment?.scoredAt) : '';
    // Nhận xét chỉ đọc khi đã chấm xong: đang chấm lại sau khi đổi CV thì
    // nhận xét cũ (nếu còn sót) không được ghép vào CV mới.
    const reviews = this.view === 'COMPLETED' ? assessment?.reviews : null;
    this.groups = groupReviews(reviews).map(group => ({
      section: group.section,
      rows: group.reviews.map(review => {
        const target = reviewTarget(this.snapshot, review.key);
        return {
          review: review,
          target: target && target !== (review.title ?? '').trim() ? target : '',
          score: typeof review.score === 'number' && Number.isFinite(review.score) ? review.score : null
        };
      })
    }));
  }

  sectionText(section: string): string {
    const lang = this.translate.currentLang || this.translate.defaultLang || '';
    return sectionName(section, key => this.translate.instant(key),
      this.snapshot?.sectionDefinitions, lang.startsWith('en'));
  }
}
