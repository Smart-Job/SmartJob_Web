// Khối "Việc làm tương tự" ở cuối trang chi tiết tin.
//
// Thẻ trong một lưới rất dễ cao thấp không đều, và đọc CSS thì không thấy: ô
// lưới có giãn ra bằng nhau, nhưng thẻ <a> mang viền NẰM TRONG ô ấy lại chỉ
// cao bằng nội dung của nó. Phải ĐO mới biết.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {of} from 'rxjs';

import {Job} from '../../../Models/job';
import {JobSearchComponent} from './job-search.component';

/** Một tin tối giản; chỉ những trường khối gợi ý thật sự đọc. */
function job(id: number, title: string, logoUrl: string | null): Job {
  return {
    id, title,
    company: {id: 7, name: 'FlexTech', tradeName: 'FlexTech', logoUrl, verificationStatus: 'VERIFIED'},
    location: null, salary: null, workType: 'ONSITE', status: 'ACTIVE'
  } as unknown as Job;
}

describe('JobSearchComponent — khối việc làm tương tự', () => {

  let fixture: ComponentFixture<JobSearchComponent>;
  let component: JobSearchComponent;
  let host: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [JobSearchComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {paramMap: convertToParamMap({}), queryParamMap: convertToParamMap({})},
            paramMap: of(convertToParamMap({})),
            queryParamMap: of(convertToParamMap({}))
          }
        }
      ]
    });

    fixture = TestBed.createComponent(JobSearchComponent);
    component = fixture.componentInstance;
    host = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();

    // Màn tự gọi vài API ngay khi dựng. KHÔNG trả lời chúng: mỗi lệnh một hình
    // dạng khác nhau, nhồi chung một payload là có *ngFor nhận phải đối tượng
    // và cả bài kiểm vỡ vì lý do chẳng liên quan. Để treo thì danh sách giữ
    // nguyên [] và khối gợi ý vẫn dựng được.
    TestBed.inject(HttpTestingController);

    // Đo thật thì phải nằm trong tài liệu và có bề ngang đủ cho hai cột.
    host.style.width = '900px';
    document.body.appendChild(host);
  });

  afterEach(() => {
    host.remove();
  });

  /** Dựng khối gợi ý với danh sách cho sẵn. */
  function show(list: Job[]): HTMLElement[] {
    // Khối gợi ý chỉ có ở MÀN CHI TIẾT; màn danh sách không dựng nó.
    component.isDetail = true;
    component.selectedId = 1;
    component.loading = false;
    component.failed = false;
    component.selected = job(1, 'Tin đang xem', null);
    component.similar = list;
    fixture.detectChanges();
    return Array.from(host.querySelectorAll<HTMLElement>('.jb-sim-btn'));
  }

  it('không có gợi ý thì KHÔNG dựng khối', () => {
    const cards = show([]);
    expect(cards.length).toBe(0);
    expect(host.querySelector('.jb-similar')).toBeNull();
  });

  it('thẻ có logo và thẻ không logo cao BẰNG NHAU', () => {
    const cards = show([
      job(11, 'Có logo', 'https://api.phhjob.click/api/v1/files/45/download'),
      job(12, 'Không logo', null),
      job(13, 'Cũng không logo', null)
    ]);
    expect(cards.length).toBe(3);

    const heights = cards.map(card => Math.round(card.getBoundingClientRect().height));
    heights.forEach((height, index) => {
      expect(Math.abs(height - heights[0]))
        .withContext('thẻ ' + index + ' cao ' + height + ', thẻ 0 cao ' + heights[0])
        .toBeLessThanOrEqual(1);
    });
  });

  it('ô logo luôn vuông 38px, dù có ảnh hay chỉ có chữ cái đầu', () => {
    show([
      job(11, 'Có logo', 'https://api.phhjob.click/api/v1/files/45/download'),
      job(12, 'Không logo', null)
    ]);

    Array.from(host.querySelectorAll<HTMLElement>('.jb-sim-logo')).forEach(box => {
      const rect = box.getBoundingClientRect();
      expect(Math.round(rect.width)).toBe(38);
      expect(Math.round(rect.height)).toBe(38);
    });
  });

  it('logo THẬT, cao gấp nhiều lần ô, vẫn không kéo thẻ cao ra', async () => {
    // Ảnh giả (URL không tải được) luôn cao 0 nên không bao giờ lộ lỗi. Đây là
    // ảnh SVG nhúng thẳng, bề ngang 40 bề cao 400 — trình duyệt giải mã thật.
    const tall = 'data:image/svg+xml;charset=utf-8,'
      + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="400">'
        + '<rect width="40" height="400" fill="#84CC16"/></svg>');

    const cards = show([job(11, 'Logo rất cao', tall), job(12, 'Không logo', null)]);

    // Chờ trình duyệt giải mã xong rồi mới đo.
    const image = host.querySelector('img.jb-sim-logo img, .jb-sim-logo img') as HTMLImageElement;
    await image.decode().catch(() => undefined);
    fixture.detectChanges();

    const heights = cards.map(card => Math.round(card.getBoundingClientRect().height));
    expect(Math.abs(heights[0] - heights[1]))
      .withContext('có logo ' + heights[0] + 'px, không logo ' + heights[1] + 'px')
      .toBeLessThanOrEqual(1);
  });

  it('tiêu đề dài không làm thẻ cao thêm — cắt bằng dấu ba chấm', () => {
    const cards = show([
      job(11, 'Chuyên viên phát triển phần mềm cấp cao mảng nền tảng dữ liệu lớn', null),
      job(12, 'Ngắn', null)
    ]);

    const heights = cards.map(card => Math.round(card.getBoundingClientRect().height));
    expect(Math.abs(heights[0] - heights[1])).toBeLessThanOrEqual(1);
  });
});
