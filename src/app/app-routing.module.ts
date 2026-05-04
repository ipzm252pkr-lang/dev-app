import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';
import { redirectUnauthorizedTo, redirectLoggedInTo, canActivate } from '@angular/fire/auth-guard';

const redirectToLogin = () => redirectUnauthorizedTo(['/login']);
const redirectToHome  = () => redirectLoggedInTo(['/home']);

const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  {
    path: 'login',
    loadChildren: () => import('./login/login.module').then(m => m.LoginPageModule),
    ...canActivate(redirectToHome)
  },
  {
    path: 'sign-up',
    loadChildren: () => import('./sign-up/sign-up.module').then(m => m.SignUpPageModule),
    ...canActivate(redirectToHome)
  },
  {
    path: 'home',
    loadChildren: () => import('./home/home.module').then(m => m.HomePageModule),
    ...canActivate(redirectToLogin)
  },
  {
    path: 'task-details',
    loadChildren: () => import('./task-details/task-details.module').then(m => m.TaskDetailsPageModule),
    ...canActivate(redirectToLogin)
  },
  {
    path: 'task-details/:id',
    loadChildren: () => import('./task-details/task-details.module').then(m => m.TaskDetailsPageModule),
    ...canActivate(redirectToLogin)
  },
  {
    path: 'map',
    loadChildren: () => import('./map/map.module').then(m => m.MapPageModule),
    ...canActivate(redirectToLogin)
  },
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })],
  exports: [RouterModule]
})
export class AppRoutingModule {}