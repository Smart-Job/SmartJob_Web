// Cấu hình khởi động ứng dụng: router, HttpClient, interceptor, đa ngữ.

import {HttpClient, provideHttpClient, withInterceptors} from '@angular/common/http';
import {ApplicationConfig, importProvidersFrom, isDevMode} from '@angular/core';
import {provideRouter, withViewTransitions} from '@angular/router';
import {TranslateLoader, TranslateModule} from '@ngx-translate/core';
import {TranslateHttpLoader} from '@ngx-translate/http-loader';

import {DEFAULT_LANGUAGE} from './app.constants';
import {routes} from './app.routes';
import {authInterceptor} from './Services/authInterceptor';

// File dịch không có mã băm trong tên nên trình duyệt hay giữ bản cũ. Lúc phát
// triển gắn thêm tham số thời gian để luôn tải bản mới; bản production giữ
// nguyên để còn cache được.
export function httpLoaderFactory(http: HttpClient): TranslateHttpLoader {
  const suffix = isDevMode() ? `.json?t=${Date.now()}` : '.json';
  return new TranslateHttpLoader(http, './assets/i18n/', suffix);
}

export const appConfig: ApplicationConfig = {
  providers: [

    provideRouter(routes, withViewTransitions()),
    provideHttpClient(withInterceptors([authInterceptor])),
    importProvidersFrom(
      TranslateModule.forRoot({
        defaultLanguage: DEFAULT_LANGUAGE,
        loader: {
          provide: TranslateLoader,
          useFactory: httpLoaderFactory,
          deps: [HttpClient],
        },
      }),
    ),
  ],
};
