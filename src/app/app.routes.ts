// Khai báo route của dự án.

import {Routes} from '@angular/router';
import {LoginComponent} from './Components/Auth/login/login.component';
import {RegisterComponent} from './Components/Auth/register/register.component';
import {HomeComponent} from './Components/Home/home/home.component';

export const routes: Routes = [
  {path: 'login', component: LoginComponent},
  {path: 'register', component: RegisterComponent},
  {path: 'home', component: HomeComponent},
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
    path: 'cv/create',
    loadComponent: () => import('./Components/Cv/create-cv/create-cv.component')
      .then(m => m.CreateCvComponent)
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

  {path: '', redirectTo: '/home', pathMatch: 'full'},
];
