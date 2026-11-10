// Trạng thái chấm CV bằng AI trên một hàng "Đơn ứng tuyển của tôi".
//
// Cố tình trông KHÁC viên trạng thái tuyển dụng: viên đó là chấm màu + chữ,
// còn đây là nhãn "AI" viền mảnh + chữ nhỏ, nằm dưới tên công ty. Hai thứ trả
// lời hai câu hỏi khác nhau — "đơn đang ở bước nào" và "AI chấm CV ra sao".
//
// Danh sách không trả reviews, nên ở đây chỉ có điểm và nhận xét tổng quan.

import {CommonModule} from '@angular/common';
import {ChangeDetectionStrategy, Component, Input, OnChanges} from '@angular/core';
import {TranslateModule} from '@ngx-translate/core';

import {AiAssessment} from '../../../Models/application';
import {aiNote, aiScore, aiStateKey, AiView, aiView} from '../../../Services/aiAssessment';

@Component({
  selector: 'app-ai-badge',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ai-badge.component.html',
  styleUrl: './ai-badge.component.scss'
})
export class AiBadgeComponent implements OnChanges {

  @Input() assessment: AiAssessment | null | undefined = null;

  view: AiView = 'NONE';
  stateKey: string = aiStateKey(null);
  score: number | null = null;
  note: string = '';

  ngOnChanges(): void {
    this.view = aiView(this.assessment);
    this.stateKey = aiStateKey(this.assessment);
    this.score = aiScore(this.assessment);
    this.note = aiNote(this.assessment);
  }
}
