// Bảng "Việc cần làm": khách không gọi API, không có việc thì không dựng,
// và chỉ đơn OFFER mới tốn thêm lệnh chi tiết.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {TokenService} from '../../../Services/tokenService';
import {TodoPanelComponent} from './todo-panel.component';

const ok = (data: unknown) => ({success: true, statusCode: 200, message: '', data});
const page = (items: unknown[]) => ok({items, totalItems: items.length, totalPages: 1});

describe('TodoPanelComponent', () => {
  let http: HttpTestingController;

  function setup(loggedIn: boolean) {
    spyOn(TokenService.prototype, 'isLoggedIn').and.returnValue(loggedIn);
    TestBed.configureTestingModule({
      imports: [TodoPanelComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(TodoPanelComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => http.verify());

  it('khách: không gọi lệnh nào, không dựng bảng', () => {
    const fixture = setup(false);
    expect(fixture.nativeElement.querySelector('.td')).toBeNull();
  });

  it('không có việc gì: ba lệnh tìm, không dựng bảng', () => {
    const fixture = setup(true);
    http.expectOne(r => r.url.endsWith('interviews/search')).flush(page([]));
    const searches = http.match(r => r.url.endsWith('applications/search'));
    expect(searches.length).toBe(2);
    searches.forEach(request => request.flush(page([])));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.td')).toBeNull();
  });

  it('đơn OFFER: đọc chi tiết để lấy hạn, rồi dẫn thẳng tới đơn', () => {
    const fixture = setup(true);
    const interviews = http.expectOne(r => r.url.endsWith('interviews/search'));
    expect(interviews.request.body).toEqual(jasmine.objectContaining({statuses: ['SCHEDULED'], upcoming: true}));
    interviews.flush(page([]));

    const searches = http.match(r => r.url.endsWith('applications/search'));
    const offerSearch = searches.find(r => r.request.body.statuses?.[0] === 'OFFER')!;
    // Lệnh "gần đây" không lọc trạng thái: trường rỗng được gọt khỏi thân lệnh.
    const recentSearch = searches.find(r => !('statuses' in r.request.body))!;
    offerSearch.flush(page([{id: 12, status: 'OFFER', postTitle: 'Java'}]));
    recentSearch.flush(page([]));

    const expires = new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString();
    http.expectOne(r => r.url.endsWith('applications/12')).flush(ok({
      id: 12, status: 'OFFER', postTitle: 'Java', company: {name: 'ACME', tradeName: null},
      offer: {status: 'SENT', expiresAt: expires, expired: false}
    }));
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('.td-row').length).toBe(1);
    expect(el.querySelector('.td-name')!.textContent).toContain('Java');
    expect(el.querySelector('.td-when')!.textContent).toContain('apps.offer.leftDays');
    expect(el.querySelector('a.td-hit')!.getAttribute('href')).toBe('/applications/12');
  });
});
