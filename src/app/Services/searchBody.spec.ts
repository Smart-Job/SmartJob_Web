// Luật chung của mọi lệnh tìm: trường rỗng không gửi, ngày đổi sang Instant
// theo giờ máy. Kèm các lệnh tìm phụ đi qua luật đó (CV, đoạn chat, hộp thư).

import {HttpClient, provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {AgentService} from './agentService';
import {NotificationHub} from './notificationHub';
import {ResumeService} from './resumeService';
import {compactBody, createdRange, dayEndIso, dayStartIso} from './searchBody';

describe('compactBody', () => {
  it('bỏ null, undefined, chuỗi trắng và mảng rỗng; giữ 0 và false', () => {
    expect(compactBody({
      page: 0, size: 20, keyword: '  ', sort: '', statuses: [], wardCode: null,
      salaryMax: undefined, primary: false, skillCodes: ['JAVA'], salaryMin: 0
    })).toEqual({page: 0, size: 20, primary: false, skillCodes: ['JAVA'], salaryMin: 0});
  });
});

describe('dayStartIso / dayEndIso', () => {
  it('đầu và cuối ngày theo giờ máy', () => {
    expect(dayStartIso('2026-11-08')).toBe(new Date(2026, 10, 8, 0, 0, 0, 0).toISOString());
    expect(dayEndIso('2026-11-08')).toBe(new Date(2026, 10, 8, 23, 59, 59, 999).toISOString());
  });

  it('chuỗi rỗng hay ngày không có thật thì null, không lăn sang ngày khác', () => {
    expect(dayStartIso('')).toBeNull();
    expect(dayStartIso('08/11/2026')).toBeNull();
    expect(dayStartIso('2026-02-30')).toBeNull();
    expect(dayEndIso('2026-13-01')).toBeNull();
  });
});

describe('createdRange', () => {
  // Độ lệch múi giờ của máy chạy test, viết như +07:00, để test không gắn với một múi giờ.
  const offsetOf = (date: Date) => {
    const minutes = -date.getTimezoneOffset();
    const pad = (n: number) => String(Math.abs(n)).padStart(2, '0');
    return (minutes < 0 ? '-' : '+') + pad(Math.trunc(minutes / 60)) + ':' + pad(minutes % 60);
  };

  it('đầu ngày "từ" và đầu ngày SAU ngày "đến", kèm độ lệch giờ máy', () => {
    const range = createdRange('2026-11-01', '2026-11-08');
    expect(range.createdFrom).toBe('2026-11-01T00:00:00' + offsetOf(new Date(2026, 10, 1)));
    expect(range.createdTo).toBe('2026-11-09T00:00:00' + offsetOf(new Date(2026, 10, 9)));
    // Cùng một Instant với nửa đêm giờ máy, đúng thứ backend so sánh.
    expect(new Date(range.createdTo!).getTime()).toBe(new Date(2026, 10, 9).getTime());
  });

  it('cùng một ngày vẫn là khoảng hợp lệ (from trước to); qua cuối tháng, cuối năm', () => {
    const one = createdRange('2026-12-31', '2026-12-31');
    expect(new Date(one.createdFrom!).getTime()).toBeLessThan(new Date(one.createdTo!).getTime());
    expect(one.createdTo!.startsWith('2027-01-01T00:00:00')).toBeTrue();
  });

  it('đầu trống hay sai dạng thì null', () => {
    expect(createdRange('', '')).toEqual({createdFrom: null, createdTo: null});
    expect(createdRange('2026-02-30', 'abc')).toEqual({createdFrom: null, createdTo: null});
    expect(createdRange('', '2026-11-05').createdFrom).toBeNull();
  });
});

describe('Các lệnh tìm phụ — không gửi trường rỗng', () => {

  let http: HttpTestingController;
  let client: HttpClient;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
  });

  it('resumes/search: không gửi templateCode, primary null hay keyword rỗng', () => {
    new ResumeService(client).searchResumes(0, 100, '').subscribe();
    expect(http.expectOne(r => r.url.endsWith('resumes/search')).request.body).toEqual({page: 0, size: 100});

    new ResumeService(client).searchResumes(0, 1, 'java', true).subscribe();
    expect(http.expectOne(r => r.url.endsWith('resumes/search')).request.body)
      .toEqual({page: 0, size: 1, keyword: 'java', primary: true});
  });

  it('resumes/search: gửi resumeSource và khoảng ngày tạo khi có, bỏ khi rỗng', () => {
    const service = new ResumeService(client);
    service.searchResumes(0, 100, '', null, {resumeSource: 'UPLOADED',
      createdFrom: '2026-11-01T00:00:00+07:00', createdTo: '2026-11-09T00:00:00+07:00'}).subscribe();
    expect(http.expectOne(r => r.url.endsWith('resumes/search')).request.body).toEqual({
      page: 0, size: 100, resumeSource: 'UPLOADED',
      createdFrom: '2026-11-01T00:00:00+07:00', createdTo: '2026-11-09T00:00:00+07:00'
    });

    service.searchResumes(0, 100, '', null, {resumeSource: null, createdFrom: null, createdTo: ''}).subscribe();
    expect(http.expectOne(r => r.url.endsWith('resumes/search')).request.body).toEqual({page: 0, size: 100});
  });

  it('agent/conversations/search: gửi keyword khi có, bỏ khi rỗng', () => {
    const agent = new AgentService(client);
    agent.searchConversations(0, 30, '').subscribe();
    expect(http.expectOne(r => r.url.endsWith('conversations/search')).request.body).toEqual({page: 0, size: 30});

    agent.searchConversations(0, 30, 'Java Hà Nội').subscribe();
    expect(http.expectOne(r => r.url.endsWith('conversations/search')).request.body)
      .toEqual({page: 0, size: 30, keyword: 'Java Hà Nội'});
  });

  it('notifications/search: setFilter gửi unreadOnly và targetType, rồi bỏ được', () => {
    const hub = TestBed.inject(NotificationHub);
    hub.reload();
    expect(http.expectOne(r => r.url.endsWith('notifications/search')).request.body).toEqual({page: 0, size: 10});

    hub.setFilter(true, 'INTERVIEW');
    expect(http.expectOne(r => r.url.endsWith('notifications/search')).request.body)
      .toEqual({page: 0, size: 10, unreadOnly: true, targetType: 'INTERVIEW'});

    hub.setFilter(false, null);
    expect(http.expectOne(r => r.url.endsWith('notifications/search')).request.body).toEqual({page: 0, size: 10});
  });

  it('notifications/search: câu trả lời của bộ lọc cũ về muộn thì bỏ', () => {
    const hub = TestBed.inject(NotificationHub);
    hub.reload();
    const old = http.expectOne(r => r.url.endsWith('notifications/search'));
    hub.setFilter(false, 'APPLICATION');
    const fresh = http.expectOne(r => r.url.endsWith('notifications/search'));

    const item = (id: number, targetType: string) => ({id, targetType, read: false, title: 't', createdAt: ''});
    fresh.flush({success: true, data: {items: [item(2, 'APPLICATION')], last: true}});
    old.flush({success: true, data: {items: [item(1, 'INTERVIEW')], last: true}});
    expect(hub.items().map(row => row.id)).toEqual([2]);
  });
});
