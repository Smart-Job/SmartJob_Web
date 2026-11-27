// Danh sách CV của người dùng dưới dạng mục chọn cho combobox.
//
// Màn tìm việc (chọn CV để ứng tuyển) và màn đơn ứng tuyển (đổi CV đã nộp)
// cùng hiện một ô chọn CV, nên nhãn phải giống hệt nhau: tên CV, kèm chữ
// "CV chính" cho CV được đánh dấu chính.

import type {ComboOption} from '../Components/Share/combobox/combobox.component';
import {ResumeSummary} from '../Models/resume';

/** `primaryLabel` là chữ đã dịch sẵn của khoá cvList.primary. */
export function resumeComboOptions(resumes: ResumeSummary[], primaryLabel: string): ComboOption[] {
  return resumes.map(cv => ({value: cv.id, label: cv.title + (cv.primary ? ' · ' + primaryLabel : '')}));
}
