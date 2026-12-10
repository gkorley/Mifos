/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Angular Imports */
import { Injectable, inject } from '@angular/core';
import { ActivatedRouteSnapshot } from '@angular/router';

/** rxjs Imports */
import { Observable } from 'rxjs';

/** Custom Services */
import { ReportsService } from 'app/reports/reports.service';
import { SettingsService } from 'app/settings/settings.service';

/**
 * Loans Transaction Reciept resolver.
 */
@Injectable()
export class LoansTransactionRecieptResolver {
  private reportsService = inject(ReportsService);
  private settingsService = inject(SettingsService);

  /**
   * Returns the Loans Transaction Reciept
   * @param {ActivatedRouteSnapshot} route Route Snapshot
   * @returns {Observable<any>}
   */
  resolve(route: ActivatedRouteSnapshot): Observable<any> {
    const transactionId = route.paramMap.get('id');
    const data = {
      'output-type': 'PDF',
      R_transactionId: transactionId
    };
    return this.reportsService.getPentahoRunReportData(
      'Loan Transaction Receipt',
      data,
      this.settingsService.tenantIdentifier,
      'en',
      'dd MMMM yyyy'
    );
  }
}
