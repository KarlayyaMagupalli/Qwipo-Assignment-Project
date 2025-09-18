import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CustomerDetailComponent } from './features/customer-detail/customer-detail.component';
import { CustomerFormComponent } from './features/customer-form/customer-form.component';
import { CustomeListComponent } from './features/custome-list/custome-list.component';

const routes: Routes = [
  { path: '', redirectTo: '/customers', pathMatch: 'full' },
  { path: 'customers', component: CustomeListComponent },
  { path: 'customers/create', component: CustomerFormComponent },  // static first
  { path: 'customers/:id/edit', component: CustomerFormComponent }, // dynamic with edit
  { path: 'customers/:id', component: CustomerDetailComponent },    // dynamic last
  { path: '**', redirectTo: '/customers' }
];


@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
