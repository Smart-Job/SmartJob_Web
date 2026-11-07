// Tải ảnh lên CV: đúng loại tệp, và địa chỉ ảnh phải là địa chỉ thật.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {CvEditComponent} from './cv-edit.component';

describe('CvEditComponent — tải ảnh lên CV', () => {

  it('gửi loại RESUME_AVATAR và dùng filePath, không dùng blob', () => {
    TestBed.configureTestingModule({
      imports: [CvEditComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        {provide: ActivatedRoute, useValue: {snapshot: {paramMap: convertToParamMap({})}}}
      ]
    });

    const component = TestBed.createComponent(CvEditComponent).componentInstance;
    const http = TestBed.inject(HttpTestingController);

    const input = document.createElement('input');
    input.type = 'file';
    const picked = new DataTransfer();
    picked.items.add(new File(['x'], 'anh.png', {type: 'image/png'}));
    input.files = picked.files;

    component.onPickAvatar({target: input} as unknown as Event);

    const request = http.expectOne(call => call.url.endsWith('/files/upload'));
    expect((request.request.body as FormData).get('type')).toBe('RESUME_AVATAR');

    request.flush({
      success: true, statusCode: 200, message: '',
      data: {id: 5, filePath: 'https://api.phhjob.click/api/v1/files/5/download', type: 'resume-avatar',
        fileName: 'anh.png', key: 'resume-avatar/anh.png'}
    });

    expect(component['content'].profile.avatarFileId).toBe(5);
    expect(component.avatarUrl).toBe('https://api.phhjob.click/api/v1/files/5/download');
  });
});
