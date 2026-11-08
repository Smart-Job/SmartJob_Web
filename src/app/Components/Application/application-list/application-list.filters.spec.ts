// Lọc hồ sơ đã nộp theo khoảng ngày nộp: gửi Instant đầu/cuối ngày theo giờ
// máy, đồng bộ với đường dẫn, và không gửi trường rỗng nào.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting, TestRequest} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, Params, provideRouter, Router} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {of} from 'rxjs';

import {TokenService} from '../../../Services/tokenService';
import {ApplicationListComponent} from './application-list.component';

describe('ApplicationListComponent — lọc theo ngày nộp', () => {

  let http: HttpTestingController;
  let navigate: jasmine.Spy;

  function setup(query: Params): ApplicationListComponent {
    spyOn(TokenService.prototype, 'isLoggedIn').and.returnValue(true);
    TestBed.configureTestingModule({
      imports: [ApplicationListComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({})),
            snapshot: {paramMap: convertToParamMap({}), queryParamMap: convertToParamMap(query)}
          }
        }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    const fixture = TestBed.createComponent(ApplicationListComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  function search(): TestRequest {
    return http.expectOne(r => r.url.endsWith('applications/search'));
  }

  function lastParams(): Params {
    const calls = navigate.calls.all();
    return calls[calls.length - 1].args[1].queryParams as Params;
  }

  it('không lọc thì không gửi keyword, statuses hay ngày nào', () => {
    setup({});
    expect(search().request.body).toEqual({page: 0, size: 20});
  });

  it('khoảng ngày trong đường dẫn thành Instant đầu ngày và cuối ngày theo giờ máy', () => {
    setup({from: '2026-11-01', to: '2026-11-05', s: 'OFFER'});
    const body = search().request.body;
    expect(body.appliedFrom).toBe(new Date(2026, 10, 1, 0, 0, 0, 0).toISOString());
    expect(body.appliedTo).toBe(new Date(2026, 10, 5, 23, 59, 59, 999).toISOString());
    expect(body.statuses).toEqual(['OFFER']);
  });

  it('ngày hỏng trong đường dẫn bị bỏ — gửi "" là backend trả 400', () => {
    setup({from: 'hôm qua', to: '2026-13-45'});
    const body = search().request.body;
    expect('appliedFrom' in body).toBeFalse();
    expect('appliedTo' in body).toBeFalse();
  });

  it('chọn ngày: về trang đầu, ghi lên đường dẫn; chọn ngược thì đổi chỗ', () => {
    const component = setup({page: '2'});
    search();
    component.dateFrom = '2026-11-09';
    component.dateTo = '2026-11-02';
    component.onDates();

    const body = search().request.body;
    expect(body.page).toBe(0);
    expect(component.dateFrom).toBe('2026-11-02');
    expect(body.appliedFrom).toBe(new Date(2026, 10, 2).toISOString());
    expect(lastParams()).toEqual({from: '2026-11-02', to: '2026-11-09'});
    expect(component.hasFilter).toBeTrue();
  });

  it('bỏ lọc thì bỏ cả khoảng ngày', () => {
    const component = setup({from: '2026-11-01'});
    search();
    component.clearFilters();
    expect(search().request.body).toEqual({page: 0, size: 20});
    expect(component.dateFrom).toBe('');
  });
});
