// Hồ sơ đã nộp bằng CV tải lên hiện tệp gốc; hỏng hoặc đơn cũ thì về tờ HTML.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {of} from 'rxjs';

import {API_URL} from '../../../app.constants';
import {TokenService} from '../../../Services/tokenService';
import {ApplicationListComponent} from './application-list.component';

const FILE_URL = API_URL + 'files/55/download';
const ok = (data: unknown) => ({success: true, statusCode: 200, message: '', data});
const file = (fileName: string) => ({id: 55, fileName, type: 'resume-source', filePath: FILE_URL, key: fileName});

describe('ApplicationListComponent — CV gốc của hồ sơ đã nộp', () => {

  let fixture: ComponentFixture<ApplicationListComponent>;
  let http: HttpTestingController;
  let el: HTMLElement;

  function open(resume: unknown): void {
    fixture.detectChanges();
    http.expectOne(r => r.url.endsWith('/applications/31'))
      .flush(ok({id: 31, status: 'APPLIED', version: 1, resumeId: 1, postTitle: 'A', histories: []}));
    fixture.detectChanges();
    http.expectOne(r => r.url.endsWith('/applications/31/resume')).flush(ok(resume));
    fixture.detectChanges();
  }

  beforeEach(() => {
    spyOn(URL, 'createObjectURL').and.returnValue('blob:test');
    spyOn(URL, 'revokeObjectURL');
    spyOn(TokenService.prototype, 'isLoggedIn').and.returnValue(true);
    TestBed.configureTestingModule({
      imports: [ApplicationListComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({id: '31'})),
            snapshot: {paramMap: convertToParamMap({id: '31'}), queryParamMap: convertToParamMap({})}
          }
        }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ApplicationListComponent);
    el = fixture.nativeElement;
  });

  it('PDF: hiện tệp gốc, không dựng tờ HTML dù có html', () => {
    open({resumeSource: 'UPLOADED', sourceFile: file('cv.pdf'), html: '<p>x</p>'});
    http.expectOne(FILE_URL).flush(new Blob(['x']));
    fixture.detectChanges();
    expect(el.querySelector('.csf-frame')).not.toBeNull();
    expect(el.querySelector('.ap-sheet')).toBeNull();
  });

  it('tệp trả 404: về tờ HTML, báo không mở được, bấm thử lại thì tải lại', () => {
    open({resumeSource: 'UPLOADED', sourceFile: file('cv.pdf'), html: '<p>x</p>'});
    http.expectOne(FILE_URL).flush(new Blob(), {status: 404, statusText: 'Not Found'});
    fixture.detectChanges();
    expect(el.querySelector('.csf-frame')).toBeNull();
    expect(el.querySelector('.ap-sheet iframe')).not.toBeNull();
    expect(el.textContent).toContain('cvFile.failed');
    expect(el.textContent).toContain('cvFile.fallback');

    (el.querySelector('.ap-file-note button') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(FILE_URL).flush(new Blob(['x']));
    fixture.detectChanges();
    expect(el.querySelector('.csf-frame')).not.toBeNull();
  });

  it('DOCX: có nút tải và vẫn có tờ HTML để đọc', () => {
    open({resumeSource: 'UPLOADED', sourceFile: file('cv.docx'), html: '<p>x</p>'});
    http.expectNone(FILE_URL);
    expect(el.textContent).toContain('cv.docx');
    expect(el.querySelector('.ap-sheet iframe')).not.toBeNull();
    expect(el.textContent).toContain('cvFile.fallback');
  });

  it('API chưa trả thông tin tệp (đơn cũ): dựng HTML như trước', () => {
    open({html: '<p>x</p>'});
    expect(el.querySelector('app-cv-source-file')).toBeNull();
    expect(el.querySelector('.ap-sheet iframe')).not.toBeNull();
    expect(el.textContent).not.toContain('cvFile.fallback');
  });

  it('BUILDER: dựng HTML, không tải tệp', () => {
    open({resumeSource: 'BUILDER', sourceFile: null, html: '<p>x</p>'});
    expect(el.querySelector('app-cv-source-file')).toBeNull();
    expect(el.querySelector('.ap-sheet iframe')).not.toBeNull();
  });
});
