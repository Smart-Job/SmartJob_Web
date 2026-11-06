// Đối tượng người dùng lưu ở máy.
//
// `updateUserData` dựng đối tượng bằng cách NHẶT TỪNG TRƯỜNG, nên trường nào
// quên là bị vứt đi lặng lẽ — không lỗi, không cảnh báo, chỉ là một thứ không
// bao giờ hiện ra. Đúng cách ảnh đại diện đã biến mất: máy chủ trả về đủ,
// thanh menu không có gì để vẽ.

import {provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting} from '@angular/common/http/testing';
import {HttpClient} from '@angular/common/http';
import {TestBed} from '@angular/core/testing';

import {TokenService} from './tokenService';
import {UserService} from './userService';

const LOGIN_DATA = {
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
  user: {
    id: 1,
    email: 'a@example.com',
    fullName: 'Nguyễn Văn A',
    phone: '0912345678',
    dateOfBirth: '1998-05-20',
    avatarFileId: 42,
    avatarUrl: 'https://api.example.com/api/v1/files/42/download',
    role: 'JOB_SEEKER',
    roleNames: [],
    permissions: [],
    active: true,
    emailVerified: true
  }
};

describe('UserService — hồ sơ lưu ở máy', () => {

  let service: UserService;

  beforeEach(() => {
    localStorage.removeItem('user');
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = new UserService(TestBed.inject(HttpClient));
  });

  afterEach(() => {
    localStorage.removeItem('user');
  });

  it('giữ lại ảnh đại diện và các trường hồ sơ khi lưu', () => {
    service.updateUserData(LOGIN_DATA);

    const stored = new TokenService().getUser()!;
    expect(stored.avatarUrl).toBe('https://api.example.com/api/v1/files/42/download');
    expect(stored.avatarFileId).toBe(42);
    expect(stored.phone).toBe('0912345678');
    expect(stored.dateOfBirth).toBe('1998-05-20');
  });

  it('vẫn giữ nguyên hai token và các trường cũ', () => {
    service.updateUserData(LOGIN_DATA);

    const stored = new TokenService().getUser()!;
    expect(stored.accessToken).toBe('access-1');
    expect(stored.refreshToken).toBe('refresh-1');
    expect(stored.email).toBe('a@example.com');
    expect(stored.emailVerified).toBeTrue();
  });

  it('sửa hồ sơ xong thì bản lưu đổi theo, token KHÔNG mất', () => {
    service.updateUserData(LOGIN_DATA);

    service.storeProfile({
      ...LOGIN_DATA.user,
      fullName: 'Nguyễn Văn B',
      avatarUrl: 'https://api.example.com/api/v1/files/99/download'
    });

    const stored = new TokenService().getUser()!;
    expect(stored.fullName).toBe('Nguyễn Văn B');
    expect(stored.avatarUrl).toContain('/files/99/');
    // Ghi đè mất token là người dùng bị đá ra ngay sau khi sửa hồ sơ.
    expect(stored.accessToken).toBe('access-1');
    expect(stored.refreshToken).toBe('refresh-1');
  });

  it('gỡ ảnh thì bản lưu cũng hết ảnh', () => {
    service.updateUserData(LOGIN_DATA);
    service.storeProfile({...LOGIN_DATA.user, avatarFileId: null, avatarUrl: null});

    expect(new TokenService().getUser()!.avatarUrl).toBeNull();
  });
});

describe('UserService — cách đăng nhập của phiên', () => {
  const data = {accessToken: 'a', refreshToken: 'r', user: {id: 1, email: 'a@b.c', fullName: 'A'}};
  let service: UserService;

  beforeEach(() => {
    localStorage.removeItem('user');
    service = new UserService({} as HttpClient);
  });

  afterEach(() => localStorage.removeItem('user'));

  it('làm mới token và sửa hồ sơ vẫn giữ cách đăng nhập', () => {
    service.updateUserData(data, 'GOOGLE');
    service.updateUserData({accessToken: 'b', refreshToken: 'c', user: data.user});
    service.storeProfile({...data.user, fullName: 'B'});
    expect(service.tokenService.getUser()?.loginMethod).toBe('GOOGLE');
  });

  it('đăng nhập lại bằng mật khẩu thì ghi đè cách cũ', () => {
    service.updateUserData(data, 'GOOGLE');
    service.updateUserData(data, 'PASSWORD');
    expect(service.tokenService.getUser()?.loginMethod).toBe('PASSWORD');
  });
});
