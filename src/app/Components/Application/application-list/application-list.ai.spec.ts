// Đánh giá CV bằng AI trên "Đơn ứng tuyển của tôi": nhãn từng hàng, đợt tuyển,
// tải lại khi còn PENDING (danh sách và chi tiết), nhận xét đặt theo snapshot,
// và đổi CV thì bỏ nhận xét cũ rồi chờ lượt chấm mới.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting, TestRequest} from '@angular/common/http/testing';
import {ComponentFixture, fakeAsync, flush, TestBed, tick} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter, Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {of} from 'rxjs';

import {AiAssessment} from '../../../Models/application';
import {createSampleResume} from '../../../Models/resume';
import {TokenService} from '../../../Services/tokenService';
import {ApplicationListComponent} from './application-list.component';

const ok = (data: unknown) => ({success: true, statusCode: 200, message: '', data});
const page = (items: unknown[]) => ok({items, page: 0, size: 20, totalItems: items.length, totalPages: 1});
const row = (id: number, aiAssessment?: AiAssessment, extra: object = {}) =>
  ({id, postId: id, postTitle: 'Tin ' + id, status: 'APPLIED', version: 1, resumeId: 1, histories: [],
    canChangeResume: true, aiAssessment, ...extra});

const TEXT = {
  apps: {
    recruitRound: 'Đợt {{no}}',
    ai: {
      scoreOf: '{{score}}/100',
      inCv: 'Trong CV đã nộp: {{item}}',
      suggestion: 'Điểm cần làm rõ / Gợi ý cải thiện',
      state: {
        NONE: 'Chưa có đánh giá AI',
        PENDING: 'Đang đánh giá CV',
        COMPLETED: 'Đã đánh giá CV',
        UNAVAILABLE: 'Tạm chưa có đánh giá AI',
        FAILED: 'Không thể đánh giá CV'
      },
      section: {SKILL: 'Kỹ năng', EXPERIENCE: 'Kinh nghiệm làm việc'}
    }
  }
};

describe('ApplicationListComponent — đánh giá CV bằng AI', () => {

  let fixture: ComponentFixture<ApplicationListComponent>;
  let http: HttpTestingController;
  let el: HTMLElement;

  function setup(id: string | null): void {
    spyOn(TokenService.prototype, 'isLoggedIn').and.returnValue(true);
    const params = convertToParamMap(id ? {id} : {});
    TestBed.configureTestingModule({
      imports: [ApplicationListComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {paramMap: of(params), snapshot: {paramMap: params, queryParamMap: convertToParamMap({})}}
        }
      ]
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('vi', TEXT);
    translate.use('vi');
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ApplicationListComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  }

  const searches = () => http.match(r => r.url.endsWith('applications/search'));
  const detailReq = (): TestRequest =>
    http.expectOne(r => r.method === 'GET' && r.url.endsWith('/applications/31'));
  const resumeReq = (): TestRequest =>
    http.expectOne(r => r.method === 'GET' && r.url.endsWith('/applications/31/resume'));

  function rowText(index: number): string {
    return (el.querySelectorAll('.ap-row')[index] as HTMLElement).textContent ?? '';
  }

  function finish(): void {
    fixture.destroy();
    flush();

  }

  describe('danh sách', () => {

    it('mỗi hàng nêu trạng thái chấm, tách khỏi viên trạng thái tuyển dụng', fakeAsync(() => {
      setup(null);
      searches()[0].flush(page([
        row(1, {status: 'COMPLETED', score: 82, note: 'Kinh nghiệm Java/Spring phù hợp'}),
        row(2, {status: 'PENDING', score: 40}),
        row(3),
        row(4, {status: 'UNAVAILABLE'}),
        row(5, {status: 'FAILED'})
      ]));
      fixture.detectChanges();

      const badges = el.querySelectorAll('.ap-row app-ai-badge');
      expect(badges.length).toBe(5);
      expect(rowText(0)).toContain('82/100');
      expect(rowText(0)).toContain('Kinh nghiệm Java/Spring phù hợp');
      expect(rowText(1)).toContain('Đang đánh giá CV');
      expect(rowText(1)).not.toContain('40/100');
      expect(rowText(2)).toContain('Chưa có đánh giá AI');
      expect(rowText(3)).toContain('Tạm chưa có đánh giá AI');
      expect(rowText(4)).toContain('Không thể đánh giá CV');
      // Nhãn AI không nằm trong viên trạng thái tuyển dụng.
      expect(el.querySelector('.ap-pill app-ai-badge')).toBeNull();
      expect(el.querySelector('.ap-ai-ref')).not.toBeNull();

      searches();
      finish();
    }));

    it('có recruitmentRound thì nêu "Đợt N" trên hàng, kể cả Đợt 1; không có thì thôi', fakeAsync(() => {
      setup(null);
      searches()[0].flush(page([row(1, undefined, {recruitmentRound: 1}), row(2, undefined, {recruitmentRound: 3}), row(3)]));
      fixture.detectChanges();
      expect(rowText(0)).toContain('Đợt 1');
      expect(rowText(1)).toContain('Đợt 3');
      expect(rowText(2)).not.toContain('Đợt');
      finish();
    }));

    it('còn PENDING: tải lại sau ~8 giây, cập nhật tại chỗ, hết PENDING thì dừng', fakeAsync(() => {
      setup(null);
      searches()[0].flush(page([row(1, {status: 'PENDING'}), row(2, {status: 'COMPLETED', score: 70})]));
      fixture.detectChanges();

      tick(7000);
      expect(searches().length).toBe(0);
      tick(1000);
      const poll = searches();
      expect(poll.length).toBe(1);
      // Gửi đúng bộ lọc của lần tìm gần nhất.
      expect(poll[0].request.body).toEqual({page: 0, size: 20});
      poll[0].flush(page([row(1, {status: 'COMPLETED', score: 82}), row(2, {status: 'COMPLETED', score: 70})]));
      fixture.detectChanges();
      expect(rowText(0)).toContain('82/100');

      tick(120000);
      expect(searches().length).toBe(0);
      finish();
    }));

    it('không có PENDING thì không tải lại', fakeAsync(() => {
      setup(null);
      searches()[0].flush(page([row(1), row(2, {status: 'FAILED'})]));
      tick(120000);
      expect(searches().length).toBe(0);
      finish();
    }));

    it('rời màn thì dừng, kể cả khi lượt đang bay', fakeAsync(() => {
      setup(null);
      searches()[0].flush(page([row(1, {status: 'PENDING'})]));
      tick(8000);
      const inFlight = searches();
      expect(inFlight.length).toBe(1);
      fixture.destroy();
      expect(inFlight[0].cancelled).toBeTrue();
      tick(120000);
      expect(searches().length).toBe(0);
      flush();

    }));
  });

  describe('chi tiết', () => {

    const snapshot = {...createSampleResume(), html: '<p>x</p>'};
    const completed: AiAssessment = {
      status: 'COMPLETED', score: 82, note: 'Phù hợp', scoredAt: '2026-11-05T08:00:00Z',
      reviews: [
        {key: 'skills:0', section: 'SKILL', title: 'Angular', score: 90, strengths: 'Đúng yêu cầu',
          gaps: 'Chưa nêu phiên bản', suggestion: 'Bổ sung phiên bản'},
        {key: 'experiences:0', section: 'EXPERIENCE', title: 'Kinh nghiệm frontend', score: 75,
          strengths: 'a', gaps: 'b', suggestion: 'c'},
        {key: 'sectionItems:0:0', section: 'VOLUNTEERING', title: 'CLB', score: 60, strengths: 'a', gaps: 'b', suggestion: 'c'}
      ]
    };

    function open(ai?: AiAssessment): void {
      setup('31');
      detailReq().flush(ok(row(31, ai)));
      resumeReq().flush(ok(snapshot));
      fixture.detectChanges();
      tick(16);
    }

    it('đã chấm: điểm, nhận xét, giờ chấm, nhận xét gom theo nhóm và trỏ vào mục của CV đã nộp', fakeAsync(() => {
      open(completed);
      const panel = el.querySelector('app-ai-review') as HTMLElement;
      const text = panel.textContent ?? '';
      expect(text).toContain('82');
      expect(text).toContain('Phù hợp');
      expect(text).toContain('apps.ai.scoredAt');
      const heads = Array.from(panel.querySelectorAll('.ai-group h5')).map(h => h.textContent ?? '');
      expect(heads[0]).toContain('Kỹ năng');
      expect(heads[1]).toContain('Kinh nghiệm làm việc');
      // Mã lạ, không có tên ở i18n hay mẫu CV: hiện nguyên mã.
      expect(heads[2]).toContain('VOLUNTEERING');
      expect(text).toContain('Điểm cần làm rõ / Gợi ý cải thiện');
      expect(text).toContain('Bổ sung phiên bản');
      // Tiêu đề trùng mục trong CV thì khỏi nhắc lại; khác thì nêu mục nào.
      expect(text).not.toContain('Trong CV đã nộp: Angular');
      expect(text).toContain('Trong CV đã nộp: Frontend Developer · Công ty CP Công nghệ Trí Việt');
      expect(text).toContain('Trong CV đã nộp: CLB Lập trình UET · Trưởng ban kỹ thuật');

      tick(120000);
      http.expectNone(r => r.url.endsWith('/applications/31'));
      finish();
    }));

    it('PENDING: không hiện điểm, tải lại tới khi xong', fakeAsync(() => {
      open({status: 'PENDING'});
      expect(el.querySelector('app-ai-review')?.textContent).toContain('Đang đánh giá CV');
      expect(el.querySelector('.ai-score')).toBeNull();

      tick(8000);
      detailReq().flush(ok(row(31, {status: 'PENDING'})));
      tick(8000);
      detailReq().flush(ok(row(31, completed)));
      fixture.detectChanges();
      expect(el.querySelector('.ai-score')?.textContent).toContain('82');
      expect(el.querySelectorAll('.ai-review').length).toBe(3);
      // Tờ CV không bị tải lại theo.
      http.expectNone(r => r.url.endsWith('/applications/31/resume'));

      tick(120000);
      http.expectNone(r => r.url.endsWith('/applications/31'));
      finish();
    }));

    it('đổi CV: bỏ ngay nhận xét cũ, đọc lại đơn và snapshot, chờ PENDING rồi tải tới khi xong', fakeAsync(() => {
      open(completed);
      const component = fixture.componentInstance;
      component.changeResumeId = 2;
      component.submitChange();
      http.expectOne(r => r.method === 'PATCH' && r.url.endsWith('/applications/31/resume'))
        .flush(ok(row(31, undefined, {resumeId: 2, version: 2})));
      fixture.detectChanges();
      expect(el.querySelectorAll('.ai-review').length).toBe(0);

      // Response của đơn chưa kịp có aiAssessment: vẫn hiện "đang đánh giá".
      detailReq().flush(ok(row(31, undefined, {resumeId: 2, version: 2})));
      resumeReq().flush(ok(snapshot));
      fixture.detectChanges();
      expect(el.querySelector('app-ai-review')?.textContent).toContain('Đang đánh giá CV');
      expect(el.querySelectorAll('.ai-review').length).toBe(0);

      tick(8000);
      detailReq().flush(ok(row(31, {status: 'PENDING'}, {resumeId: 2, version: 2})));
      tick(8000);
      detailReq().flush(ok(row(31, completed, {resumeId: 2, version: 2})));
      fixture.detectChanges();
      expect(el.querySelectorAll('.ai-review').length).toBe(3);

      tick(120000);
      http.expectNone(r => r.url.endsWith('/applications/31'));
      finish();
    }));

    it('đơn cũ không có lượt chấm: "chưa có đánh giá", không polling', fakeAsync(() => {
      open(undefined);
      expect(el.querySelector('app-ai-review')?.textContent).toContain('Chưa có đánh giá AI');
      tick(120000);
      http.expectNone(r => r.url.endsWith('/applications/31'));
      finish();
    }));
  });
});
