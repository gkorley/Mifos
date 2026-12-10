/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { Route } from '../core/route/route.service';

import { SelfServiceShellComponent } from './self-service-shell/self-service-shell.component';
import { SelfServiceUsersComponent } from './users/self-service-users.component';
import { CreateSelfServiceUserComponent } from './users/create-self-service-user/create-self-service-user.component';
import { ViewUserComponent } from '../users/view-user/view-user.component';
import { EditUserComponent } from '../users/edit-user/edit-user.component';
import { AppConfigurationComponent } from './app-configuration/app-configuration.component';
import { TaskManagementComponent } from './task-management/task-management.component';

import { SelfServiceUsersResolver } from './users/self-service-users.resolver';
import { UsersTemplateResolver } from '../users/users-template.resolver';
import { UserResolver } from '../users/user.resolver';

const routes: Routes = [
  Route.withShell([
    {
      path: 'self-service',
      component: SelfServiceShellComponent,
      data: { title: 'Self Service', breadcrumb: 'Self Service' },
      children: [
        {
          path: '',
          redirectTo: 'users',
          pathMatch: 'full'
        },
        {
          path: 'users',
          data: { title: 'Self Service Users', breadcrumb: 'Self Service Users' },
          children: [
            {
              path: '',
              component: SelfServiceUsersComponent,
              resolve: { users: SelfServiceUsersResolver }
            },
            {
              path: 'create',
              component: CreateSelfServiceUserComponent,
              data: { title: 'Create Self Service User', breadcrumb: 'Create' },
              resolve: { usersTemplate: UsersTemplateResolver }
            },
            {
              path: ':id',
              data: { title: 'View User', routeParamBreadcrumb: 'id' },
              children: [
                {
                  path: '',
                  component: ViewUserComponent,
                  resolve: { user: UserResolver }
                },
                {
                  path: 'edit',
                  component: EditUserComponent,
                  data: { title: 'Edit User', breadcrumb: 'Edit', routeResolveBreadcrumb: false },
                  resolve: {
                    user: UserResolver,
                    usersTemplate: UsersTemplateResolver
                  }
                }
              ]
            }
          ]
        },
        {
          path: 'app-configuration',
          component: AppConfigurationComponent,
          data: { title: 'App Configuration', breadcrumb: 'App Configuration' }
        },
        {
          path: 'task-management',
          component: TaskManagementComponent,
          data: { title: 'Task Management', breadcrumb: 'Task Management' }
        }
      ]
    }
  ])
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
  providers: [
    SelfServiceUsersResolver,
    UsersTemplateResolver,
    UserResolver
  ]
})
export class SelfServiceRoutingModule {}
