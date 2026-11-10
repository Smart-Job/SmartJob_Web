import {provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting} from '@angular/common/http/testing';
import {CUSTOM_ELEMENTS_SCHEMA} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {BehaviorSubject} from 'rxjs';
import {CHAT_SOCKET_FACTORY, ChatService} from '../../../Services/chatService';
import {MenuComponent} from '../../Share/menu/menu.component';
import {MessagesComponent} from './messages.component';

function fakeJwt(): string {
  const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '');
  return `${encode({alg: 'none'})}.${encode({exp: Math.floor(Date.now() / 1000) + 3600})}.sig`;
}

describe('MessagesComponent', () => {
  let fixture: ComponentFixture<MessagesComponent>;
  let component: MessagesComponent;
  let chat: ChatService;
  const query = new BehaviorSubject(convertToParamMap({c: '7'}));

  beforeEach(async () => {
    localStorage.setItem('user', JSON.stringify({id: 42, accessToken: fakeJwt(), refreshToken: fakeJwt()}));
    await TestBed.configureTestingModule({
      imports: [MessagesComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {provide: ActivatedRoute, useValue: {queryParamMap: query.asObservable(), snapshot: {}}},
        // Không bao giờ mở kết nối thật trong bài thử.
        {provide: CHAT_SOCKET_FACTORY, useValue: () => ({send() {}, close() {}} as unknown as WebSocket)}
      ]
    })
      // Thanh menu kéo theo chuông thông báo, mà chuông mở EventSource thật:
      // bỏ nó ra khỏi bài thử này.
      .overrideComponent(MessagesComponent, {
        remove: {imports: [MenuComponent]},
        add: {schemas: [CUSTOM_ELEMENTS_SCHEMA]}
      })
      .compileComponents();
    chat = TestBed.inject(ChatService);
    fixture = TestBed.createComponent(MessagesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    chat.stop();
    localStorage.removeItem('user');
  });

  it('hiện nội dung tin bằng chữ, không bao giờ dựng HTML', () => {
    chat.threads.set({
      7: {
        messages: [{
          id: 1, conversationId: 7, sequence: 1, senderId: 9, clientMessageId: 'a',
          content: '<img src="x" onerror="alert(1)"><b>đậm</b>', createdAt: '2026-11-10T03:00:00Z',
          status: 'sent', key: 'm1'
        }],
        state: 'ready', hasMoreBefore: false, nextBeforeSequence: null, loadingOlder: false,
        olderError: false, synced: 1, syncError: false
      }
    });
    fixture.detectChanges();
    const bubble: HTMLElement = fixture.nativeElement.querySelector('.ms-bubble');
    expect(bubble.textContent).toContain('<img');
    expect(bubble.querySelector('img')).toBeNull();
    expect(bubble.querySelector('b')).toBeNull();
  });

  it('Enter gửi, Shift+Enter thì không', () => {
    const send = spyOn(component, 'submit');
    component.onComposerKey(new KeyboardEvent('keydown', {key: 'Enter', shiftKey: true}));
    expect(send).not.toHaveBeenCalled();
    component.onComposerKey(new KeyboardEvent('keydown', {key: 'Enter'}));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('không cho gửi nội dung chỉ có khoảng trắng', () => {
    chat.threads.set({
      7: {
        messages: [], state: 'ready', hasMoreBefore: false, nextBeforeSequence: null, loadingOlder: false,
        olderError: false, synced: 0, syncError: false
      }
    });
    component.draft = '   \n  ';
    expect(component.canSend).toBeFalse();
    component.draft = ' chào ';
    expect(component.canSend).toBeTrue();
  });
});
