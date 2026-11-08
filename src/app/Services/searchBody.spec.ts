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
import {compactBody, dayEndIso, dayStartIso} from './searchBody';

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
