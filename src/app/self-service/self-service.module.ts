/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { NgModule } from '@angular/core';
import { SharedModule } from '../shared/shared.module';
import { SelfServiceRoutingModule } from './self-service-routing.module';
import { SelfServiceShellComponent } from './self-service-shell/self-service-shell.component';
import { SelfServiceUsersComponent } from './users/self-service-users.component';
import { CreateSelfServiceUserComponent } from './users/create-self-service-user/create-self-service-user.component';
import { AppConfigurationComponent } from './app-configuration/app-configuration.component';
import { TaskManagementComponent } from './task-management/task-management.component';

@NgModule({
  imports: [
    SharedModule,
    SelfServiceRoutingModule,
    SelfServiceShellComponent,
    SelfServiceUsersComponent,
    CreateSelfServiceUserComponent,
    AppConfigurationComponent,
    TaskManagementComponent
  ]
})
export class SelfServiceModule {}
