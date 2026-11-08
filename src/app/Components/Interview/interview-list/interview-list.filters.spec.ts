// Lọc lịch phỏng vấn theo khoảng ngày hẹn (from/to của interviews/search).
// keyword và needsAction backend bỏ qua với ứng viên, nên ở đây chỉ kiểm hai
// trường mới và luật không gửi trường rỗng.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting, TestRequest} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, Params, provideRouter, Router} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {of} from 'rxjs';

import {TokenService} from '../../../Services/tokenService';
import {InterviewListComponent} from './interview-list.component';

describe('InterviewListComponent — lọc theo ngày hẹn', () => {

  let http: HttpTestingController;
  let navigate: jasmine.Spy;

  function setup(query: Params): InterviewListComponent {
    spyOn(TokenService.prototype, 'isLoggedIn').and.returnValue(true);
    TestBed.configureTestingModule({
      imports: [InterviewListComponent, TranslateModule.forRoot()],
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
    const fixture = TestBed.createComponent(InterviewListComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  function search(): TestRequest {
    return http.expectOne(r => r.url.endsWith('interviews/search'));
  }

  function lastParams(): Params {
    const calls = navigate.calls.all();
    return calls[calls.length - 1].args[1].queryParams as Params;
  }

  it('không lọc thì thân lệnh chỉ còn page và size', () => {
    setup({});
    expect(search().request.body).toEqual({page: 0, size: 20});
  });

  it('from/to đi cùng các bộ lọc sẵn có', () => {
    setup({from: '2026-11-10', to: '2026-11-20', upcoming: '1', application: '31'});
    expect(search().request.body).toEqual({
      page: 0, size: 20, upcoming: true, applicationId: 31,
      from: new Date(2026, 10, 10, 0, 0, 0, 0).toISOString(),
      to: new Date(2026, 10, 20, 23, 59, 59, 999).toISOString()
    });
  });

  it('chọn một đầu: chỉ gửi đầu đó, về trang đầu, ghi lên đường dẫn', () => {
    const component = setup({page: '4'});
    search();
    component.dateTo = '2026-12-01';
    component.onDates();

    const body = search().request.body;
    expect(body.page).toBe(0);
    expect('from' in body).toBeFalse();
    expect(body.to).toBe(new Date(2026, 11, 1, 23, 59, 59, 999).toISOString());
    expect(lastParams()).toEqual({to: '2026-12-01'});
  });

  it('bỏ lọc thì bỏ cả khoảng ngày', () => {
    const component = setup({from: '2026-11-10'});
    search();
    component.clearFilters();
    expect(search().request.body).toEqual({page: 0, size: 20});
    expect(component.hasFilter).toBeFalse();
  });
});
