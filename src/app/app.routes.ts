// Khai báo route của dự án.

import {Routes} from '@angular/router';

export const routes: Routes = [
  // MỌI màn đều nạp lười. Ba màn này từng nạp sẵn, và vì thế mở bất cứ trang
  // nào cũng phải tải kèm cả trang chủ lẫn hai biểu mẫu đăng nhập/đăng ký —
  // cùng toàn bộ style của chúng. Hai app kia đã nạp lười hết từ lâu.
  {
    path: 'login',
    loadComponent: () => import('./Components/Auth/login/login.component')
      .then(m => m.LoginComponent)
  },
  {
    path: 'register',
    loadComponent: () => import('./Components/Auth/register/register.component')
      .then(m => m.RegisterComponent)
  },
  {
    path: 'home',
    loadComponent: () => import('./Components/Home/home/home.component')
      .then(m => m.HomeComponent)
  },
  {
    path: 'jobs',
    loadComponent: () => import('./Components/Job/job-search/job-search.component')
      .then(m => m.JobSearchComponent)
  },
  {
    // Cùng một màn: đường dẫn riêng cho từng tin để chia sẻ và mở thẳng được.
    path: 'jobs/:id',
    loadComponent: () => import('./Components/Job/job-search/job-search.component')
      .then(m => m.JobSearchComponent)
  },
  {
    path: 'applications',
    loadComponent: () => import('./Components/Application/application-list/application-list.component')
      .then(m => m.ApplicationListComponent)
  },
  {
    // Cùng một màn: đường dẫn riêng cho từng đơn để mở thẳng và quay lại được.
    path: 'applications/:id',
    loadComponent: () => import('./Components/Application/application-list/application-list.component')
      .then(m => m.ApplicationListComponent)
  },
  {
    // Tin nhắn với nhà tuyển dụng. ?c=<mã hội thoại> mở thẳng một cuộc.
    path: 'messages',
    loadComponent: () => import('./Components/Chat/messages/messages.component')
      .then(m => m.MessagesComponent)
  },
  {
    path: 'interviews',
    loadComponent: () => import('./Components/Interview/interview-list/interview-list.component')
      .then(m => m.InterviewListComponent)
  },
  {
    // Cùng một màn: đường dẫn riêng cho từng buổi, để thư mời dẫn thẳng tới nó.
    path: 'interviews/:id',
    loadComponent: () => import('./Components/Interview/interview-list/interview-list.component')
      .then(m => m.InterviewListComponent)
  },
  {
    // Soạn CV không theo mẫu tạm ẩn vì backend chưa có API lưu nó. Ai giữ link
    // cũ thì đưa về chọn mẫu. Có API thì đổi lại thành:
    //   loadComponent: () => import('./Components/Cv/create-cv/create-cv.component')
    //     .then(m => m.CreateCvComponent)
    path: 'cv/create',
    redirectTo: 'cv/templates'
  },
  {
    path: 'cv/templates',
    loadComponent: () => import('./Components/Cv/cv-templates/cv-templates.component')
      .then(m => m.CvTemplatesComponent)
  },
  {
    path: 'cv/mine',
    loadComponent: () => import('./Components/Cv/cv-list/cv-list.component')
      .then(m => m.CvListComponent)
  },
  {
    // Cùng một thành phần, đổi mặt theo đường dẫn: danh sách hay một bản CV.
    path: 'cv/mine/:id',
    loadComponent: () => import('./Components/Cv/cv-list/cv-list.component')
      .then(m => m.CvListComponent)
  },
  {
    path: 'cv/edit/:id',
    loadComponent: () => import('./Components/Cv/cv-edit/cv-edit.component')
      .then(m => m.CvEditComponent)
  },
  {
    // Tìm công ty theo tên. PHẢI khai trước 'companies/:id', nếu không ':id'
    // nuốt luôn mọi đường dẫn con.
    path: 'companies',
    loadComponent: () => import('./Components/Company/company-search/company-search.component')
      .then(m => m.CompanySearchComponent)
  },
  {
    // Trang công ty công khai. Mở từ tên hoặc logo công ty trên một tin.
    path: 'companies/:id',
    loadComponent: () => import('./Components/Company/company-page/company-page.component')
      .then(m => m.CompanyPageComponent)
  },
  {
    path: 'profile',
    loadComponent: () => import('./Components/Profile/profile/profile.component')
      .then(m => m.ProfileComponent)
  },

  {
    // Hướng dẫn cài SmartJob như ứng dụng (PWA). Cố ý KHÔNG có liên kết nào
    // trên web trỏ tới đây: đường dẫn này để gửi tay hoặc in thành mã QR.
    path: 'cai-dat-ung-dung',
    loadComponent: () => import('./Components/Install/install-page/install-page.component')
      .then(m => m.InstallPageComponent)
  },
  {path: '', redirectTo: '/home', pathMatch: 'full'},

  // Địa chỉ lạ (kể cả /index.html, bookmark cũ, link gõ sai): đưa về trang
  // đầu thay vì để Angular báo NG04002 và bỏ trang trắng.
  {path: '**', redirectTo: '/home'},
];
