/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'mifosx-self-service-shell',
  templateUrl: './self-service-shell.component.html',
  styleUrls: ['./self-service-shell.component.scss'],
  imports: [RouterOutlet]
})
export class SelfServiceShellComponent {}
