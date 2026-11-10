// Nhãn đợt tuyển trên lịch phỏng vấn của ứng viên: "Đợt N" lấy từ
// recruitmentRound, tách hẳn khỏi vòng phỏng vấn (roundNo), không suy từ ngày.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter, Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {of} from 'rxjs';

import {Interview} from '../../../Models/interview';
import {TokenService} from '../../../Services/tokenService';
import {InterviewListComponent} from './interview-list.component';

const ok = (data: unknown) => ({success: true, statusCode: 200, message: '', data});

function interview(id: number, extra: Partial<Interview> = {}): Partial<Interview> {
  return {
    id, applicationId: 801, roundNo: 1, roundTitle: null, type: 'ONLINE', status: 'SCHEDULED',
    scheduledAt: '2026-12-01T02:00:00Z', durationMinutes: 30, serverTime: '2026-11-10T02:00:00Z',
    post: {id: 42, title: 'Lập trình viên'}, company: null, needsAction: false, canJoin: false,
    ...extra
  };
}

describe('InterviewListComponent — nhãn đợt tuyển', () => {

  let fixture: ComponentFixture<InterviewListComponent>;
  let http: HttpTestingController;

  function setup(id: string | null): InterviewListComponent {
    spyOn(TokenService.prototype, 'isLoggedIn').and.returnValue(true);
    const params = convertToParamMap(id ? {id} : {});
    TestBed.configureTestingModule({
      imports: [InterviewListComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {paramMap: of(params), snapshot: {paramMap: params, queryParamMap: convertToParamMap({})}}
        }
      ]
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('vi', {iv: {round: 'Vòng phỏng vấn {{round}}', recruitRound: 'Đợt {{no}}'}});
    translate.use('vi');
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(InterviewListComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  afterEach(() => fixture?.destroy());

  it('recruitmentRound ra "Đợt N"; vắng hay không hợp lệ thì rỗng', () => {
    const component = setup(null);
    expect(component.recruitRoundText(interview(1, {recruitmentRound: 2}) as Interview)).toBe('Đợt 2');
    expect(component.recruitRoundText(interview(1) as Interview)).toBe('');
    expect(component.recruitRoundText(interview(1, {recruitmentRound: 0}) as Interview)).toBe('');
  });

  it('không lấy roundNo làm đợt, cũng không suy từ ngày', () => {
    const component = setup(null);
    const row = interview(1, {roundNo: 3, scheduledAt: '2027-05-01T02:00:00Z'}) as Interview;
    expect(component.recruitRoundText(row)).toBe('');
    expect(component.roundName(row)).toBe('Vòng phỏng vấn 3');
  });

  it('hàng danh sách: tiêu đề là vòng phỏng vấn, "Đợt N" nằm ở dòng phụ', () => {
    setup(null);
    http.expectOne(r => r.url.endsWith('interviews/search')).flush(ok({
      items: [interview(1, {recruitmentRound: 2, roundNo: 1}), interview(2, {roundNo: 2})],
      page: 0, size: 20, totalItems: 2, totalPages: 1
    }));
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll('.iv-row') as NodeListOf<HTMLElement>;
    expect(rows[0].querySelector('.iv-row-title')?.textContent).toBe('Vòng phỏng vấn 1');
    expect(rows[0].querySelector('.iv-row-sub .iv-batch')?.textContent).toBe('Đợt 2');
    expect(rows[1].querySelector('.iv-batch')).toBeNull();
    expect(rows[1].querySelector('.iv-row-title')?.textContent).toBe('Vòng phỏng vấn 2');
  });

  it('màn chi tiết: "Đợt N" cạnh tên công ty', () => {
    setup('5');
    http.match(r => r.url.endsWith('interviews/5'))
      .forEach(req => req.flush(ok(interview(5, {recruitmentRound: 3, roundNo: 2}))));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.iv-co .iv-batch')?.textContent).toBe('Đợt 3');
    expect(el.querySelector('.iv-head h1')?.textContent).toBe('Vòng phỏng vấn 2');
  });
});
