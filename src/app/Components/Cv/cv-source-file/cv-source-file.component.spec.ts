import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {SimpleChange} from '@angular/core';
import {ComponentFixture, TestBed, fakeAsync, tick} from '@angular/core/testing';
import {TranslateModule} from '@ngx-translate/core';

import {ResumeSourceFile} from '../../../Models/resume';
import {TokenService} from '../../../Services/tokenService';
import {API_URL} from '../../../app.constants';
import {CvSourceFileComponent} from './cv-source-file.component';

const FILE_URL = API_URL + 'files/1/download';

function source(fileName: string, filePath = FILE_URL): ResumeSourceFile {
  return {id: 1, filePath, type: 'resume-source', fileName, key: fileName};
}

describe('CvSourceFileComponent', () => {

  let fixture: ComponentFixture<CvSourceFileComponent>;
  let http: HttpTestingController;
  let created: Blob[];

  function show(file: ResumeSourceFile | null): HTMLElement {
    fixture.componentInstance.file = file;
    fixture.componentInstance.ngOnChanges({file: new SimpleChange(null, file, true)});
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  beforeEach(() => {
    created = [];
    spyOn(URL, 'createObjectURL').and.callFake((blob: Blob | MediaSource) => {
      created.push(blob as Blob);
      return 'blob:test-' + created.length;
    });
    spyOn(URL, 'revokeObjectURL');
    spyOn(TokenService.prototype, 'getToken').and.returnValue('abc');

    TestBed.configureTestingModule({
      imports: [CvSourceFileComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CvSourceFileComponent);
  });

  afterEach(() => http.verify());

  it('PDF: tải bằng token, ép kiểu PDF rồi hiện trong iframe', () => {
    const el = show(source('cv.PDF'));
    const request = http.expectOne(FILE_URL);
    expect(request.request.headers.get('Authorization')).toBe('Bearer abc');
    expect(request.request.responseType).toBe('blob');

    request.flush(new Blob(['<script></script>'], {type: 'text/html'}));
    fixture.detectChanges();

    expect(created[0].type).toBe('application/pdf');
    expect(el.querySelector('iframe')).not.toBeNull();
  });

  it('đường dẫn ở máy chủ khác API thì không gọi', fakeAsync(() => {
    const other = 'https://files.example.test/1';
    const el = show(source('cv.pdf', other));
    tick();
    http.expectNone(other);
    fixture.detectChanges();
    expect(el.textContent).toContain('cvFile.failed');
  }));

  it('DOCX: không tải khi mở, bấm mới tải và lưu đúng tên tệp', () => {
    const click = spyOn(HTMLAnchorElement.prototype, 'click');
    const el = show(source('cv.docx'));
    http.expectNone(FILE_URL);
    expect(el.querySelector('iframe')).toBeNull();
    expect(el.querySelector('.csf-state')!.textContent).toContain('cvFile.noPreview');

    fixture.componentInstance.download();
    http.expectOne(FILE_URL).flush(new Blob(['x']));
    expect(click).toHaveBeenCalledTimes(1);
    expect((click.calls.mostRecent().object as HTMLAnchorElement).download).toBe('cv.docx');

    // Bấm lại dùng bản đã có, không tải lần hai.
    fixture.componentInstance.download();
    http.expectNone(FILE_URL);
    expect(click).toHaveBeenCalledTimes(2);
  });

  it('thiếu tệp gốc thì báo rõ, không gọi API', () => {
    const el = show(null);
    expect(el.textContent).toContain('cvFile.missing');
    http.expectNone(FILE_URL);
  });

  it('tải hỏng thì cho thử lại', () => {
    const el = show(source('cv.pdf'));
    http.expectOne(FILE_URL).flush(new Blob(), {status: 404, statusText: 'Not Found'});
    fixture.detectChanges();
    expect(el.textContent).toContain('cvFile.failed');

    (el.querySelector('.csf-state button') as HTMLButtonElement).click();
    http.expectOne(FILE_URL).flush(new Blob(['x']));
    fixture.detectChanges();
    expect(el.querySelector('iframe')).not.toBeNull();
  });

  it('rời màn thì thu hồi object URL', () => {
    show(source('cv.pdf'));
    http.expectOne(FILE_URL).flush(new Blob(['x']));
    fixture.destroy();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test-1');
  });
});
