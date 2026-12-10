/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { Component, inject } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { TenantContextService } from 'app/core/tenant/tenant-context.service';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';

/**
 * Full-width ribbon shown on every page while the session is on a non-live tenant (e.g. the sandbox),
 * so nobody mistakes demo data for BIM's books or posts real business into the wrong tenant.
 */
@Component({
  selector: 'mifosx-tenant-banner',
  templateUrl: './tenant-banner.component.html',
  styleUrls: ['./tenant-banner.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    FaIconComponent
  ]
})
export class TenantBannerComponent {
  tenantContext = inject(TenantContextService);
}
