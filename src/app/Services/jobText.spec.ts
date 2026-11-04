// Nhãn "Nổi bật" trên màn tìm việc.
//
// Chỗ dễ sai và im lặng: backend trả `featured: true` kèm `featuredUntil` đã ở
// quá khứ — cờ chỉ được dọn khi tin được chạm tới lần sau. Đọc mỗi cái cờ là
// gắn nhãn nổi bật cho một tin đã hết hạn nổi bật, và chẳng có gì báo lỗi.

import {TranslateService} from '@ngx-translate/core';

import {Job} from '../Models/job';
import {JobText} from './jobText';

/** Chỉ cần vài trường; phần còn lại của Job không dính tới phép kiểm này. */
function job(featured?: boolean, featuredUntil?: string | null): Job {
  return {featured, featuredUntil} as Job;
}

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 86400000).toISOString();
}

describe('JobText.isFeatured', () => {

  const text = new JobText(null as unknown as TranslateService);

  it('cờ bật và hạn còn ở tương lai: có nổi bật', () => {
    expect(text.isFeatured(job(true, daysFromNow(4)))).toBeTrue();
  });

  it('cờ bật nhưng hạn ĐÃ QUA: không nổi bật nữa', () => {
    expect(text.isFeatured(job(true, daysFromNow(-1)))).toBeFalse();
  });

  it('cờ tắt thì hạn còn hay hết cũng không nổi bật', () => {
    expect(text.isFeatured(job(false, daysFromNow(9)))).toBeFalse();
    expect(text.isFeatured(job(undefined, daysFromNow(9)))).toBeFalse();
  });

  it('cờ bật mà không có hạn: tin là cờ', () => {
    expect(text.isFeatured(job(true, null))).toBeTrue();
    expect(text.isFeatured(job(true, undefined))).toBeTrue();
  });

  it('hạn là chuỗi hỏng thì vẫn coi là nổi bật, không nuốt mất tin', () => {
    // Thà hiện thừa một nhãn còn hơn im lặng bỏ nhãn của một tin đã trả tiền.
    expect(text.isFeatured(job(true, 'không-phải-ngày'))).toBeTrue();
  });
});
