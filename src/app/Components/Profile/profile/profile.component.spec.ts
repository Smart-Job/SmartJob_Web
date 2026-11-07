// Chọn ảnh đại diện xong phải thấy ảnh ngay, không cần tải lại trang.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {API_URL} from '../../../app.constants';
import {ProfileComponent} from './profile.component';

describe('ProfileComponent — ảnh đại diện', () => {

  let fixture: ComponentFixture<ProfileComponent>;
  let http: HttpTestingController;

  function pick(filePath: string): void {
    const input = document.createElement('input');
    input.type = 'file';
    const picked = new DataTransfer();
    picked.items.add(new File(['x'], 'anh.png', {type: 'image/png'}));
    input.files = picked.files;

    fixture.componentInstance.onPickAvatar({target: input} as unknown as Event);
    http.expectOne(call => call.url.endsWith('/files/upload')).flush({
      success: true, statusCode: 200, message: '',
      data: {id: 42, filePath, type: 'avatar', fileName: 'anh.png', key: 'avatar/anh.png'}
    });
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProfileComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProfileComponent);
    fixture.detectChanges();
    http.expectOne(call => call.url.endsWith('users/me')).flush({
      success: true, statusCode: 200, message: '',
      data: {id: 1, email: 'a@b.c', fullName: 'A', avatarUrl: API_URL + 'files/1/download'}
    });
    fixture.detectChanges();
  });

  it('ảnh mới thay ảnh cũ ngay sau khi tải lên, chưa cần lưu', () => {
    const url = API_URL + 'files/42/download';
    pick(url);
    expect(fixture.componentInstance.avatarUrl).toBe(url);
    expect(fixture.componentInstance.pickedAvatarId).toBe(42);
    expect(fixture.nativeElement.querySelector('.profile-avatar img').getAttribute('src')).toBe(url);
  });

  it('đường dẫn tương đối được ghép vào máy chủ API', () => {
    pick('/api/v1/files/42/download');
    expect(fixture.componentInstance.avatarUrl).toBe(new URL(API_URL).origin + '/api/v1/files/42/download');
  });
});
