// Đánh giá CV bằng AI: nhãn trạng thái, gom nhận xét, đọc key vào snapshot CV
// đã nộp, và bộ hẹn giờ tải lại khi còn PENDING.

import {discardPeriodicTasks, fakeAsync, tick} from '@angular/core/testing';
import {Observable, of, Subject, throwError} from 'rxjs';

import {AiAssessment, CvReview} from '../Models/application';
import {createSampleResume} from '../Models/resume';
import {
  aiNote,
  aiScore,
  aiStateKey,
  aiView,
  groupReviews,
  isAiPending,
  PendingPoller,
  reviewTarget,
  sectionName
} from './aiAssessment';

const review = (key: string, section: string, title = key): CvReview =>
  ({key, section, title, score: 70, strengths: 's', gaps: 'g', suggestion: 'x'});

describe('aiAssessment — trạng thái chấm sang nhãn', () => {

  it('vắng aiAssessment hoặc vắng status là "chưa có đánh giá"', () => {
    expect(aiView(undefined)).toBe('NONE');
    expect(aiView(null)).toBe('NONE');
    expect(aiView({} as AiAssessment)).toBe('NONE');
    expect(aiStateKey(undefined)).toBe('apps.ai.state.NONE');
  });

  it('bốn trạng thái của backend giữ nguyên, trạng thái lạ coi như tạm chưa có', () => {
    expect(aiStateKey({status: 'PENDING'})).toBe('apps.ai.state.PENDING');
    expect(aiStateKey({status: 'COMPLETED'})).toBe('apps.ai.state.COMPLETED');
    expect(aiStateKey({status: 'UNAVAILABLE'})).toBe('apps.ai.state.UNAVAILABLE');
    expect(aiStateKey({status: 'FAILED'})).toBe('apps.ai.state.FAILED');
    expect(aiView({status: 'RETRYING'} as unknown as AiAssessment)).toBe('UNAVAILABLE');
  });

  it('điểm và nhận xét chỉ hiện khi COMPLETED', () => {
    const done: AiAssessment = {status: 'COMPLETED', score: 82, note: ' Phù hợp '};
    expect(aiScore(done)).toBe(82);
    expect(aiNote(done)).toBe('Phù hợp');
    // PENDING mà còn sót điểm cũ thì vẫn giấu.
    expect(aiScore({status: 'PENDING', score: 50, note: 'cũ'})).toBeNull();
    expect(aiNote({status: 'PENDING', score: 50, note: 'cũ'})).toBe('');
    expect(aiScore({status: 'COMPLETED'})).toBeNull();
    expect(aiScore({status: 'FAILED', score: 10})).toBeNull();
  });

  it('chỉ PENDING mới cần tải lại', () => {
    expect(isAiPending({status: 'PENDING'})).toBeTrue();
    expect(isAiPending({status: 'FAILED'})).toBeFalse();
    expect(isAiPending(undefined)).toBeFalse();
  });
});

describe('aiAssessment — gom nhận xét theo section', () => {

  it('giữ thứ tự xuất hiện của section và của nhận xét trong nhóm', () => {
    const groups = groupReviews([
      review('skills:0', 'SKILL'), review('experiences:0', 'EXPERIENCE'), review('skills:1', 'SKILL')
    ]);
    expect(groups.map(g => g.section)).toEqual(['SKILL', 'EXPERIENCE']);
    expect(groups[0].reviews.map(r => r.key)).toEqual(['skills:0', 'skills:1']);
  });

  it('không có reviews thì rỗng; section trống về OTHER', () => {
    expect(groupReviews(undefined)).toEqual([]);
    expect(groupReviews([review('x', '')])[0].section).toBe('OTHER');
  });

  it('tên section: i18n, rồi tên mẫu CV đặt, cuối cùng là chính mã', () => {
    const t = (key: string) => key === 'apps.ai.section.SKILL' ? 'Kỹ năng' : key;
    const defs = [{code: 'VOLUNTEER', name: 'Tình nguyện', nameEn: 'Volunteering', kind: '', required: false, maxItems: 5}];
    expect(sectionName('SKILL', t, defs, false)).toBe('Kỹ năng');
    expect(sectionName('VOLUNTEER', t, defs, false)).toBe('Tình nguyện');
    expect(sectionName('VOLUNTEER', t, defs, true)).toBe('Volunteering');
    expect(sectionName('CUSTOM_X', t, defs, false)).toBe('CUSTOM_X');
    // Section đã biết mà bản dịch chưa nạp: không hiện khoá i18n ra màn.
    expect(sectionName('EDUCATION', t, null, false)).toBe('EDUCATION');
  });
});

describe('aiAssessment — key của nhận xét sang mục trong snapshot', () => {

  const cv = createSampleResume();

  it('đọc đủ các dạng key của tài liệu', () => {
    expect(reviewTarget(cv, 'profile:headline')).toBe('Frontend Developer');
    expect(reviewTarget(cv, 'profile:summary')).toContain('Lập trình viên frontend');
    expect(reviewTarget(cv, 'skills:1')).toBe('TypeScript');
    expect(reviewTarget(cv, 'experiences:0')).toBe('Frontend Developer · Công ty CP Công nghệ Trí Việt');
    expect(reviewTarget(cv, 'educations:0')).toBe('Kỹ sư · Đại học Công nghệ - ĐHQGHN');
    expect(reviewTarget(cv, 'projects:0')).toBe('SmartJob');
    expect(reviewTarget(cv, 'certificates:0')).toBe('TOEIC 850 · IIG Việt Nam');
    expect(reviewTarget(cv, 'languages:1')).toBe('Tiếng Nhật');
    expect(reviewTarget(cv, 'links:0')).toBe('GitHub');
    expect(reviewTarget(cv, 'sectionItems:0:0')).toBe('CLB Lập trình UET · Trưởng ban kỹ thuật');
    expect(reviewTarget(cv, 'sectionItems:1:0')).toBe('Giải Nhì Olympic Tin học · Cấp trường');
  });

  it('chỉ số từ 0; vượt mảng, key lạ hay không có snapshot thì rỗng, không đoán', () => {
    expect(reviewTarget(cv, 'skills:0')).toBe('Angular');
    expect(reviewTarget(cv, 'skills:99')).toBe('');
    expect(reviewTarget(cv, 'sectionItems:0:5')).toBe('');
    expect(reviewTarget(cv, 'sectionItems:0')).toBe('');
    expect(reviewTarget(cv, 'profile:email')).toBe('');
    expect(reviewTarget(cv, 'skills:-1')).toBe('');
    expect(reviewTarget(cv, 'whatever:0')).toBe('');
    expect(reviewTarget(null, 'skills:0')).toBe('');
  });

  it('đoạn dài bị cắt gọn để làm nhãn', () => {
    const long = {...cv, profile: {...cv.profile, summary: 'a'.repeat(300)}};
    expect(reviewTarget(long, 'profile:summary').length).toBeLessThanOrEqual(90);
  });
});

describe('PendingPoller — tải lại khi còn PENDING', () => {

  const options = {base: 8000, max: 30000, steady: 3};

  it('PENDING thì hẹn lượt sau 8 giây; hết PENDING thì dừng', fakeAsync(() => {
    const answers = [true, false];
    const calls: number[] = [];
    const poller = new PendingPoller(() => {
      calls.push(Date.now());
      return of(answers.shift() ?? false);
    }, options);

    poller.watch(true);
    tick(7999);
    expect(calls.length).toBe(0);
    tick(1);
    expect(calls.length).toBe(1);
    tick(8000);
    expect(calls.length).toBe(2);
    // Lượt thứ hai trả "hết PENDING": không hẹn gì nữa.
    expect(poller.active).toBeFalse();
    tick(60000);
    expect(calls.length).toBe(2);
  }));

  it('không PENDING ngay từ đầu thì không gọi gì', fakeAsync(() => {
    const spy = jasmine.createSpy('tick').and.returnValue(of(false));
    const poller = new PendingPoller(spy, options);
    poller.watch(false);
    tick(60000);
    expect(spy).not.toHaveBeenCalled();
  }));

  it('không bao giờ chồng hai lượt: lượt đang bay thì watch không đặt thêm', fakeAsync(() => {
    const flights: Subject<boolean>[] = [];
    const poller = new PendingPoller(() => {
      const flight = new Subject<boolean>();
      flights.push(flight);
      return flight;
    }, options);

    poller.watch(true);
    poller.watch(true);
    tick(8000);
    expect(flights.length).toBe(1);

    // Đang bay: dữ liệu từ nơi khác về cũng không đặt lượt mới, chờ bao lâu cũng vậy.
    poller.watch(true);
    tick(60000);
    expect(flights.length).toBe(1);

    flights[0].next(true);
    flights[0].complete();
    tick(8000);
    expect(flights.length).toBe(2);
    flights[1].next(false);
    flights[1].complete();
    expect(poller.active).toBeFalse();
  }));

  it('giãn nhịp dần sau vài lượt, tới tối đa 30 giây, và không có trần số lượt', () => {
    const poller = new PendingPoller(() => of(true), options);
    expect([0, 1, 2].map(n => poller.delay(n))).toEqual([8000, 8000, 8000]);
    expect(poller.delay(3)).toBe(12000);
    expect(poller.delay(4)).toBe(18000);
    expect(poller.delay(5)).toBe(27000);
    expect(poller.delay(6)).toBe(30000);
    expect(poller.delay(100)).toBe(30000);
  });

  it('vẫn PENDING mãi thì vẫn hỏi tiếp, ở nhịp đã giãn', fakeAsync(() => {
    let calls = 0;
    const poller = new PendingPoller(() => {
      calls++;
      return of(true);
    }, options);
    poller.watch(true);
    tick(8000 * 3 + 12000 + 18000 + 27000 + 30000 * 10);
    expect(calls).toBe(16);
    poller.stop();
  }));

  it('lỗi mạng: coi như còn PENDING, thử lại', fakeAsync(() => {
    let calls = 0;
    const poller = new PendingPoller((): Observable<boolean> => {
      calls++;
      return calls === 1 ? throwError(() => new Error('down')) : of(false);
    }, options);
    poller.watch(true);
    tick(8000);
    tick(8000);
    expect(calls).toBe(2);
    expect(poller.active).toBeFalse();
  }));

  it('stop(): huỷ hẹn giờ, huỷ lượt đang bay, và bỏ qua mọi watch sau đó', fakeAsync(() => {
    const flight = new Subject<boolean>();
    let calls = 0;
    const poller = new PendingPoller(() => {
      calls++;
      return flight;
    }, options);
    poller.watch(true);
    tick(8000);
    expect(calls).toBe(1);
    poller.stop();
    expect(flight.observed).toBeFalse();
    poller.watch(true);
    tick(60000);
    expect(calls).toBe(1);
    expect(poller.active).toBeFalse();
    discardPeriodicTasks();
  }));

  it('reset(): bắt đầu lại từ nhịp đầu', fakeAsync(() => {
    const poller = new PendingPoller(() => of(true), options);
    poller.watch(true);
    tick(8000 * 3 + 12000);
    expect(poller.count).toBe(4);
    poller.reset();
    expect(poller.count).toBe(0);
    expect(poller.active).toBeFalse();
    poller.watch(true);
    expect(poller.delay()).toBe(8000);
    poller.stop();
  }));
});
