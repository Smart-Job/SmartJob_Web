import {Routes} from '@angular/router';
import {LoginComponent} from './Components/Auth/login/login.component';
import {RegisterComponent} from './Components/Auth/register/register.component';
import {HomeComponent} from './Components/Home/home/home.component';

// Khai báo route của dự án mới tại đây, theo đúng kiểu của dự án cũ.
export const routes: Routes = [
  {path: 'login', component: LoginComponent},
  {path: 'register', component: RegisterComponent},
  {path: 'home', component: HomeComponent},
  {
    path: 'cv/create',
    loadComponent: () => import('./Components/Cv/create-cv/create-cv.component')
      .then(m => m.CreateCvComponent)
  },
  {path: '', redirectTo: '/home', pathMatch: 'full'},
];
