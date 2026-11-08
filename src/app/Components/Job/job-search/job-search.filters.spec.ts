// Bộ lọc khác của màn tìm việc: đọc từ đường dẫn, gửi đúng lên posts/search,
// ghi ngược lại đường dẫn, và KHÔNG gửi trường rỗng nào — backend trả 400 cho
// "" ở các trường enum như sort hay salaryMode.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting, TestRequest} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, Params, provideRouter, Router} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {of} from 'rxjs';

import {JobSearchComponent} from './job-search.component';

const ok = (data: unknown) => ({success: true, statusCode: 200, message: '', data});
const emptyPage = ok({content: [], totalPages: 0, totalElements: 0});

describe('JobSearchComponent — bộ lọc khác', () => {

  let http: HttpTestingController;
  let navigate: jasmine.Spy;

  function setup(query: Params): JobSearchComponent {
    TestBed.configureTestingModule({
      imports: [JobSearchComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {paramMap: convertToParamMap({}), queryParamMap: convertToParamMap(query)},
            paramMap: of(convertToParamMap({})),
            queryParamMap: of(convertToParamMap(query))
          }
        }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    const fixture = TestBed.createComponent(JobSearchComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  function searches(): TestRequest[] {
    return http.match(r => r.url.endsWith('posts/search'));
  }

  function lastParams(): Params {
    const calls = navigate.calls.all();
    return calls[calls.length - 1].args[1].queryParams as Params;
  }

  it('không lọc gì thì thân lệnh chỉ còn page và size — không trường rỗng nào', () => {
    setup({});
    const [request] = searches();
    expect(request.request.body).toEqual({page: 0, size: 20});
  });

  it('đọc bộ lọc khác từ đường dẫn và gửi đủ lên posts/search', () => {
    const component = setup({
      prov: '1', ward: '25', skills: 'JAVA,SQL', benefits: 'BONUS',
      smin: '10000000', smax: '30000000', cur: 'VND', smode: 'RANGE', neg: '1',
      exp: '3', days: '7', hot: '1', sort: 'NEWEST', page: '2'
    });
    // Có tỉnh thì màn nạp luôn danh sách phường của tỉnh đó.
    expect(http.match(r => r.url.endsWith('provinces/1/wards')).length).toBe(1);

    const [request] = searches();
    expect(request.request.body).toEqual({
      page: 1, size: 20, provinceCode: 1, wardCode: 25,
      skillCodes: ['JAVA', 'SQL'], benefitCodes: ['BONUS'],
      salaryMin: 10000000, salaryMax: 30000000, currency: 'VND', salaryMode: 'RANGE',
      includeNegotiable: true, experienceYears: 3, postedWithinDays: 7,
      featuredOnly: true, sort: 'NEWEST'
    });
    // Mở sẵn vùng bộ lọc khác, để người nhận đường dẫn thấy vì sao kết quả bị lọc.
    expect(component.moreOpen).toBeTrue();
    // phường, kỹ năng, quyền lợi, lương, kiểu lương, kinh nghiệm, ngày đăng, nổi bật.
    expect(component.moreCount).toBe(8);
  });

  it('giá trị hỏng trong đường dẫn bị bỏ, không gửi lên', () => {
    setup({sort: 'RANDOM', smode: 'FREE', days: '9', exp: '-2', cur: 'BTC', ward: '25'});
    const [request] = searches();
    // ward không có tỉnh đi kèm cũng vô nghĩa nên bị bỏ.
    expect(request.request.body).toEqual({page: 0, size: 20});
  });

  it('includeNegotiable chỉ gửi khi đã có khoảng lương hoặc tiền tệ', () => {
    const component = setup({neg: '1'});
    expect(searches()[0].request.body.includeNegotiable).toBeUndefined();

    component.salaryMin = 15000000;
    component.onSearch();
    const body = searches()[0].request.body;
    expect(body.salaryMin).toBe(15000000);
    expect(body.includeNegotiable).toBeTrue();
  });

  it('khoảng lương gõ ngược thì đổi chỗ hai đầu', () => {
    const component = setup({});
    searches();
    component.salaryMin = 40000000;
    component.salaryMax = 10000000;
    component.onSearch();
    const body = searches()[0].request.body;
    expect(body.salaryMin).toBe(10000000);
    expect(body.salaryMax).toBe(40000000);
  });

  it('bật một kỹ năng: về trang đầu, gửi skillCodes, ghi lên đường dẫn', () => {
    const component = setup({page: '3'});
    searches();
    component.toggleCode('skillCodes', 'JAVA');
    const body = searches()[0].request.body;
    expect(body.page).toBe(0);
    expect(body.skillCodes).toEqual(['JAVA']);
    expect(lastParams()).toEqual({skills: 'JAVA'});

    component.toggleCode('skillCodes', 'JAVA');
    expect(searches()[0].request.body.skillCodes).toBeUndefined();
    expect(lastParams()).toEqual({});
  });

  it('đổi tỉnh thì bỏ phường cũ và nạp phường của tỉnh mới', () => {
    const component = setup({prov: '1', ward: '25'});
    searches();
    http.match(r => r.url.endsWith('provinces/1/wards'));

    component.provinceCode = '79';
    component.onProvince();
    expect(http.match(r => r.url.endsWith('provinces/79/wards')).length).toBe(1);
    const body = searches()[0].request.body;
    expect(body.provinceCode).toBe(79);
    expect(body.wardCode).toBeUndefined();
  });

  it('bỏ bộ lọc khác giữ nguyên dải chính', () => {
    const component = setup({prov: '1', exp: '2', hot: '1', sort: 'EXPIRING_SOON'});
    searches();
    component.clearMore();
    expect(searches()[0].request.body).toEqual({page: 0, size: 20, provinceCode: 1});
    expect(component.moreCount).toBe(0);
  });

  it('cùng một lệnh đang bay thì không gửi lại (change của ô số + submit của form)', () => {
    const component = setup({});
    searches();
    component.experienceYears = 2;
    component.onSearch();
    component.onSearch();
    expect(searches().length).toBe(1);
  });

  it('chỉ câu trả lời của lệnh cuối cùng được vẽ ra', () => {
    const component = setup({});
    const [first] = searches();
    component.featuredOnly = true;
    component.onSearch();
    const [second] = searches();

    second.flush(ok({content: [{id: 2, title: 'Mới'}], totalPages: 1, totalElements: 1}));
    first.flush(emptyPage);
    expect(component.jobs.map(job => job.id)).toEqual([2]);
  });
});
