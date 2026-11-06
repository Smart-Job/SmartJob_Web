// Chia thẻ theo nguồn gốc CV: CV web dựng từ HTML như cũ, CV tải lên hiện tệp gốc.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {CvListComponent} from './cv-list.component';

const ok = (data: unknown) => ({success: true, statusCode: 200, message: '', data});

const built = (id: number) => ({id, title: 'Web ' + id, primary: false, templateCode: 'basic',
  resumeSource: 'BUILDER', lastSavedAt: '2026-10-06T08:00:00Z'});
const uploaded = (id: number) => ({...built(id), title: 'Up ' + id, resumeSource: 'UPLOADED'});

describe('CvListComponent — thẻ theo nguồn gốc', () => {

  let fixture: ComponentFixture<CvListComponent>;
  let http: HttpTestingController;

  const isSearch = (url: string) => url.endsWith('/resumes/search');
  const isOne = (id: number) => (url: string) => url.endsWith('/resumes/' + id);

  function setup(id: string | null, query: Record<string, string> = {}): void {
    TestBed.configureTestingModule({
      imports: [CvListComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {snapshot: {
            paramMap: convertToParamMap(id ? {id} : {}),
            queryParamMap: convertToParamMap(query)
          }}
        }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CvListComponent);
    fixture.detectChanges();
  }

  function list(rows: unknown[]): void {
    const request = http.expectOne(r => isSearch(r.url));
    expect(request.request.body.size).toBe(100);
    request.flush(ok({items: rows}));
    fixture.detectChanges();
  }

  const names = () => Array.from<Element>(fixture.nativeElement.querySelectorAll('.cl-row-name'))
    .map(node => node.textContent);

  it('mặc định mở thẻ web, chỉ lấy chi tiết cho CV web', () => {
    setup(null);
    list([built(1), uploaded(2)]);
    expect(names()).toEqual(['Web 1']);
    http.expectOne(r => isOne(1)(r.url));
    http.expectNone(r => isOne(2)(r.url));
  });

  it('sang thẻ tải lên: hiện biểu tượng tệp, không gọi chi tiết, không dựng iframe', () => {
    setup(null);
    list([built(1), uploaded(2)]);
    fixture.componentInstance.onTab('UPLOADED');
    fixture.detectChanges();

    expect(names()).toEqual(['Up 2']);
    expect(fixture.nativeElement.querySelector('.cl-thumb--file')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.cl-thumb iframe')).toBeNull();
    http.expectNone(r => isOne(2)(r.url));
  });

  it('quay lại thẻ cũ không gọi lại API', () => {
    setup(null);
    list([built(1), uploaded(2)]);
    http.expectOne(r => isOne(1)(r.url));
    fixture.componentInstance.onTab('UPLOADED');
    fixture.componentInstance.onTab('BUILDER');
    http.expectNone(r => isOne(1)(r.url));
  });

  it('chỉ có CV tải lên thì tự mở thẻ đó', () => {
    setup(null);
    list([uploaded(2)]);
    expect(fixture.componentInstance.tab).toBe('UPLOADED');
  });

  it('thẻ ghi trên đường dẫn thì giữ nguyên dù trống', () => {
    setup(null, {tab: 'built'});
    list([uploaded(2)]);
    expect(fixture.componentInstance.tab).toBe('BUILDER');
    expect(names()).toEqual([]);
  });

  it('CV cũ không có trường nguồn gốc nằm ở thẻ web', () => {
    setup(null);
    list([{...built(1), resumeSource: undefined}]);
    expect(names()).toEqual(['Web 1']);
  });

  it('chia trang theo từng thẻ', () => {
    setup(null);
    const rows = Array.from({length: 13}, (_, index) => built(index + 1));
    list([...rows, uploaded(99)]);
    expect(fixture.componentInstance.totalPages).toBe(2);
    expect(names().length).toBe(12);

    fixture.componentInstance.goPage(1);
    fixture.detectChanges();
    expect(names()).toEqual(['Web 13']);
  });

  it('không có kết quả tìm vẫn còn ô tìm để sửa từ khoá', () => {
    setup(null, {q: 'zzz'});
    list([]);
    expect(fixture.nativeElement.querySelector('.cl-search')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('cvList.noMatch');
  });

  it('chi tiết CV tải lên: hiện tệp gốc, không dựng từ HTML dù có html', () => {
    setup('2');
    http.expectOne(r => isOne(2)(r.url)).flush(ok({
      id: 2, title: 'Up', primary: false, resumeSource: 'UPLOADED', lastSavedAt: '',
      version: {html: '<p>ban dung</p>'},
      sourceFile: {id: 7, filePath: 'https://api.phhjob.click/api/v1/files/7/download',
        type: 'resume-source', fileName: 'cv.docx', key: 'k'}
    }));
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('app-cv-source-file')).not.toBeNull();
    expect(el.querySelector('.cl-sheet')).toBeNull();
    expect(el.textContent).toContain('cv.docx');
  });

  it('chi tiết CV web: vẫn dựng từ HTML như cũ', () => {
    setup('1');
    http.expectOne(r => isOne(1)(r.url)).flush(ok({
      id: 1, title: 'Web', primary: false, resumeSource: 'BUILDER', lastSavedAt: '',
      version: {html: '<p>ban dung</p>'}, sourceFile: null
    }));
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('app-cv-source-file')).toBeNull();
    expect(el.querySelector('.cl-sheet iframe')).not.toBeNull();
  });
});
