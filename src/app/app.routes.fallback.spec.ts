import {routes} from './app.routes';

describe('app.routes — địa chỉ lạ', () => {
  it('route cuối là ** về /home để không còn trang trắng', () => {
    const last = routes[routes.length - 1];
    expect(last.path).toBe('**');
    expect(last.redirectTo).toBe('/home');
  });
});
