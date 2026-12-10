/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Angular Imports */
import { Component, OnInit, inject } from '@angular/core';
import {
  MatTable,
  MatColumnDef,
  MatHeaderCellDef,
  MatHeaderCell,
  MatCellDef,
  MatCell,
  MatFooterCellDef,
  MatFooterCell,
  MatHeaderRowDef,
  MatHeaderRow,
  MatRowDef,
  MatRow,
  MatFooterRowDef,
  MatFooterRow
} from '@angular/material/table';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';

/** Custom Services */
import { HomeService } from '../../home.service';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';

/** Fixed ageing buckets, in order, with a green-to-red risk colour ramp. */
const AGEING_BUCKETS = [
  'Current',
  '1-30 days',
  '31-60 days',
  '61-90 days',
  '91-180 days',
  '180+ days'
];
const BUCKET_COLORS = [
  '#27ae60',
  '#a3c93a',
  '#f1c40f',
  '#e67e22',
  '#e74c3c',
  '#a93226'
];

/** One days-past-due bucket of the ageing table. */
interface AgeingRow {
  bucket: string;
  color: string;
  loans: number;
  outstanding: number;
  /** Share of total principal outstanding, 0-1. */
  share: number;
}

/**
 * Loan Ageing (PAR) Table Component.
 */
@Component({
  selector: 'mifosx-loan-ageing-table',
  templateUrl: './loan-ageing-table.component.html',
  styleUrls: ['./loan-ageing-table.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    FaIconComponent,
    MatTable,
    MatColumnDef,
    MatHeaderCellDef,
    MatHeaderCell,
    MatCellDef,
    MatCell,
    MatFooterCellDef,
    MatFooterCell,
    MatHeaderRowDef,
    MatHeaderRow,
    MatRowDef,
    MatRow,
    MatFooterRowDef,
    MatFooterRow
  ]
})
export class LoanAgeingTableComponent implements OnInit {
  private homeService = inject(HomeService);

  displayedColumns: string[] = [
    'bucket',
    'loans',
    'outstanding',
    'share'
  ];
  rows: AgeingRow[] = [];
  totalLoans = 0;
  totalOutstanding = 0;
  loading = true;
  loadError = false;

  ngOnInit() {
    this.loadData();
  }

  loadData() {
    this.homeService.getLoanAgeingAnalysis().subscribe({
      next: (data: any[]) => {
        const rows = AGEING_BUCKETS.map((label, i) => {
          const row = Array.isArray(data) ? data.find((r) => r['Bucket'] === label) : null;
          return {
            bucket: label,
            color: BUCKET_COLORS[i],
            loans: row ? Number(row['Loans'] ?? 0) : 0,
            outstanding: row ? Number(row['Outstanding'] ?? 0) : 0,
            share: 0
          };
        });
        this.totalLoans = rows.reduce((sum, r) => sum + r.loans, 0);
        this.totalOutstanding = rows.reduce((sum, r) => sum + r.outstanding, 0);
        rows.forEach((r) => (r.share = this.totalOutstanding ? r.outstanding / this.totalOutstanding : 0));
        this.rows = rows;
        this.loading = false;
      },
      error: () => {
        this.loadError = true;
        this.loading = false;
      }
    });
  }
}
