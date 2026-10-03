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
    path: 'cv/create',
    loadComponent: () => import('./Components/Cv/create-cv/create-cv.component')
      .then(m => m.CreateCvComponent)
  },
  {
    path: 'profile',
    loadComponent: () => import('./Components/Profile/profile/profile.component')
      .then(m => m.ProfileComponent)
  },

  {path: '', redirectTo: '/home', pathMatch: 'full'},
];
