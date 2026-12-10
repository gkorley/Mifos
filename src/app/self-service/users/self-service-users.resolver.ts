/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { UsersService } from '../../users/users.service';

@Injectable()
export class SelfServiceUsersResolver {
  private usersService = inject(UsersService);

  resolve(): Observable<any> {
    return this.usersService.getUsers().pipe(map((users: any[]) => users.filter((u: any) => u.isSelfServiceUser)));
  }
}
