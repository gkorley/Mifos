/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Angular Imports */
import { Component, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { UntypedFormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Location } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Subscription } from 'rxjs';
import {
  MatTableDataSource,
  MatTable,
  MatColumnDef,
  MatHeaderCellDef,
  MatHeaderCell,
  MatCellDef,
  MatCell,
  MatHeaderRowDef,
  MatHeaderRow,
  MatRowDef,
  MatRow,
  MatNoDataRow
} from '@angular/material/table';
import { MatSort, MatSortHeader } from '@angular/material/sort';
import { MatPaginator } from '@angular/material/paginator';
import { MatTabGroup, MatTab, MatTabLabel } from '@angular/material/tabs';
import { MatIconButton } from '@angular/material/button';
import { MatTooltip } from '@angular/material/tooltip';
import { MatProgressBar } from '@angular/material/progress-bar';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import * as ExcelJS from 'exceljs';

/** Custom Services */
import { HomeService } from '../home.service';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';

/** Instalment statuses from "Loans Due By Date", in display order. */
const DUE_STATUSES = [
  'Unpaid',
  'Part paid',
  'Paid',
  'Written off'
];

/** One instalment from the "Loans Due By Date" report. */
interface DueRow {
  officer: string;
  client: string;
  clientNo: string;
  mobileNo: string;
  loanAccount: string;
  product: string;
  instalment: number;
  totalDue: number;
  paid: number;
  outstanding: number;
  status: string;
  daysOverdue: number;
  loanId: number;
  clientId: number;
  raw: Record<string, any>;
}

/** One repayment from the "Loan Repayments By Date" report. */
interface RepaymentRow {
  postedOn: Date | null;
  officer: string;
  client: string;
  clientNo: string;
  loanAccount: string;
  product: string;
  type: string;
  amount: number;
  principal: number;
  interest: number;
  charges: number;
  paymentType: string;
  receiptNo: string;
  postedBy: string;
  loanId: number;
  clientId: number;
  raw: Record<string, any>;
}

/**
 * Loans Due & Repayments page: for one date, every instalment falling due and every repayment received.
 * Both lists come from Table reports, so the figures match Reports -> Loan -> "Loans Due By Date" /
 * "Loan Repayments By Date" run for the same date.
 */
@Component({
  selector: 'mifosx-loans-due-repayments',
  templateUrl: './loans-due-repayments.component.html',
  styleUrls: ['./loans-due-repayments.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    FaIconComponent,
    MatTable,
    MatColumnDef,
    MatHeaderCellDef,
    MatHeaderCell,
    MatCellDef,
    MatCell,
    MatHeaderRowDef,
    MatHeaderRow,
    MatRowDef,
    MatRow,
    MatNoDataRow,
    MatSort,
    MatSortHeader,
    MatPaginator,
    MatTabGroup,
    MatTab,
    MatTabLabel,
    MatIconButton,
    MatTooltip,
    MatProgressBar
  ]
})
export class LoansDueRepaymentsComponent implements OnInit, OnDestroy {
  private homeService = inject(HomeService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private location = inject(Location);

  readonly dueStatuses = DUE_STATUSES;

  dateControl = new UntypedFormControl(new Date());
  searchControl = new UntypedFormControl('');
  officerControl = new UntypedFormControl('');
  /** '' = all statuses; otherwise one of DUE_STATUSES. */
  statusFilter = '';
  /** 0 = Loans Due, 1 = Repayments Received. */
  tabIndex = 0;

  dueColumns: string[] = [
    'client',
    'loanAccount',
    'product',
    'officer',
    'instalment',
    'totalDue',
    'paid',
    'outstanding',
    'status',
    'daysOverdue',
    'mobileNo'
  ];
  repaymentColumns: string[] = [
    'postedOn',
    'client',
    'loanAccount',
    'product',
    'amount',
    'principal',
    'interest',
    'charges',
    'paymentType',
    'receiptNo',
    'postedBy'
  ];

  dueSource = new MatTableDataSource<DueRow>([]);
  repaymentSource = new MatTableDataSource<RepaymentRow>([]);
  officers: string[] = [];

  dueLoading = false;
  repaymentLoading = false;
  dueError = '';
  repaymentError = '';

  dueSummary = this.emptyDueSummary();
  repaymentSummary = this.emptyRepaymentSummary();

  private dueRows: DueRow[] = [];
  private repaymentRows: RepaymentRow[] = [];
  private subscriptions = new Subscription();
  private dueRequest: Subscription;
  private repaymentRequest: Subscription;

  /** Sort and paginator live inside @if blocks, so they are re-attached whenever the tables are re-created. */
  @ViewChild('dueSort') set dueSort(sort: MatSort) {
    if (sort) {
      this.dueSource.sort = sort;
    }
  }
  @ViewChild('duePaginator') set duePaginator(paginator: MatPaginator) {
    if (paginator) {
      this.dueSource.paginator = paginator;
    }
  }
  @ViewChild('repaymentSort') set repaymentSort(sort: MatSort) {
    if (sort) {
      this.repaymentSource.sort = sort;
    }
  }
  @ViewChild('repaymentPaginator') set repaymentPaginator(paginator: MatPaginator) {
    if (paginator) {
      this.repaymentSource.paginator = paginator;
    }
  }

  ngOnInit() {
    this.dueSource.filterPredicate = (row: DueRow) => this.matchesFilters(row) && this.matchesStatus(row);
    this.repaymentSource.filterPredicate = (row: RepaymentRow) => this.matchesFilters(row);

    this.subscriptions.add(this.dateControl.valueChanges.subscribe(() => this.load()));
    this.subscriptions.add(this.searchControl.valueChanges.subscribe(() => this.applyFilters()));
    this.subscriptions.add(this.officerControl.valueChanges.subscribe(() => this.applyFilters()));
    // follows the address bar, so Back/Forward, a pasted link or the dashboard card (no date = today) all work while
    // the page is already open; date changes made on the page update the URL without a navigation (see syncUrl)
    this.subscriptions.add(
      this.route.queryParamMap.subscribe((params) => {
        this.tabIndex = params.get('view') === 'repayments' ? 1 : 0;
        this.dateControl.setValue(this.parseIsoDate(params.get('date')) || new Date(), { emitEvent: false });
        this.load();
      })
    );
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
    this.dueRequest?.unsubscribe();
    this.repaymentRequest?.unsubscribe();
  }

  /** Moves the selected date by a number of days (-1 = previous day). */
  shiftDay(days: number) {
    const current: Date = this.dateControl.value || new Date();
    this.dateControl.setValue(new Date(current.getFullYear(), current.getMonth(), current.getDate() + days));
  }

  setToday() {
    this.dateControl.setValue(new Date());
  }

  onTabChange(index: number) {
    this.tabIndex = index;
    this.syncUrl();
  }

  toggleStatus(status: string) {
    this.statusFilter = this.statusFilter === status ? '' : status;
    this.applyFilters();
  }

  /** Loads both lists for the selected date; a newer date cancels requests still running for an older one. */
  load() {
    const date = this.isoDate(this.dateControl.value);
    if (!date) {
      return;
    }
    this.syncUrl();

    this.dueRequest?.unsubscribe();
    this.dueLoading = true;
    this.dueError = '';
    this.dueRequest = this.homeService.getLoansDueByDate(date).subscribe({
      next: (data: any[]) => {
        this.dueRows = (Array.isArray(data) ? data : []).map((raw) => this.toDueRow(raw));
        this.dueLoading = false;
        this.refreshOfficers();
        this.applyFilters();
      },
      error: (error: HttpErrorResponse) => {
        this.dueRows = [];
        this.dueLoading = false;
        this.dueError = this.errorKey(error);
        this.refreshOfficers();
        this.applyFilters();
      }
    });

    this.repaymentRequest?.unsubscribe();
    this.repaymentLoading = true;
    this.repaymentError = '';
    this.repaymentRequest = this.homeService.getLoanRepaymentsByDate(date).subscribe({
      next: (data: any[]) => {
        this.repaymentRows = (Array.isArray(data) ? data : []).map((raw) => this.toRepaymentRow(raw));
        this.repaymentLoading = false;
        this.refreshOfficers();
        this.applyFilters();
      },
      error: (error: HttpErrorResponse) => {
        this.repaymentRows = [];
        this.repaymentLoading = false;
        this.repaymentError = this.errorKey(error);
        this.refreshOfficers();
        this.applyFilters();
      }
    });
  }

  /** Re-filters both tables and recomputes the summaries from what the search and officer filters leave. */
  applyFilters() {
    const trigger = `${this.searchControl.value}|${this.officerControl.value}|${this.statusFilter}`;
    this.dueSource.data = this.dueRows;
    this.repaymentSource.data = this.repaymentRows;
    // the filter string only has to change and be non-empty for the predicates to run; they read the controls
    this.dueSource.filter = trigger;
    this.repaymentSource.filter = trigger;
    this.dueSource.paginator?.firstPage();
    this.repaymentSource.paginator?.firstPage();
    this.dueSummary = this.summariseDue(this.dueRows.filter((row) => this.matchesFilters(row)));
    this.repaymentSummary = this.summariseRepayments(this.repaymentSource.filteredData);
  }

  exportDue() {
    const date = this.isoDate(this.dateControl.value);
    this.exportToXlsx(
      `Loans Due ${date}`,
      this.dueSource.filteredData.map((row) => row.raw)
    );
  }

  exportRepayments() {
    const date = this.isoDate(this.dateControl.value);
    this.exportToXlsx(
      `Loan Repayments ${date}`,
      this.repaymentSource.filteredData.map((row) => row.raw)
    );
  }

  statusClass(status: string): string {
    return 'status-' + status.toLowerCase().replace(/\s+/g, '-');
  }

  private matchesFilters(row: DueRow | RepaymentRow): boolean {
    const officer = this.officerControl.value;
    if (officer && row.officer !== officer) {
      return false;
    }
    const text = (this.searchControl.value || '').trim().toLowerCase();
    if (!text) {
      return true;
    }
    return [
      row.client,
      row.clientNo,
      row.loanAccount,
      row.product,
      row.officer
    ].some((value) => (value || '').toLowerCase().includes(text));
  }

  private matchesStatus(row: DueRow): boolean {
    return !this.statusFilter || row.status === this.statusFilter;
  }

  private refreshOfficers() {
    const names = new Set<string>();
    this.dueRows.forEach((row) => names.add(row.officer));
    this.repaymentRows.forEach((row) => names.add(row.officer));
    this.officers = Array.from(names).sort();
    if (this.officerControl.value && !names.has(this.officerControl.value)) {
      this.officerControl.setValue('', { emitEvent: false });
    }
  }

  private toDueRow(raw: Record<string, any>): DueRow {
    return {
      officer: raw['Loan Officer'] || '-',
      client: raw['Client'] || '',
      clientNo: raw['Client No'] || '',
      mobileNo: raw['Mobile No'] || '',
      loanAccount: raw['Loan Account'] || '',
      product: raw['Product'] || '',
      instalment: Number(raw['Instalment'] ?? 0),
      totalDue: Number(raw['Total Due'] ?? 0),
      paid: Number(raw['Paid'] ?? 0),
      outstanding: Number(raw['Outstanding'] ?? 0),
      status: raw['Status'] || '',
      daysOverdue: Number(raw['Days Overdue'] ?? 0),
      loanId: raw['Loan Id'],
      clientId: raw['Client Id'],
      raw
    };
  }

  private toRepaymentRow(raw: Record<string, any>): RepaymentRow {
    return {
      postedOn: this.toDate(raw['Posted On (GMT)']),
      officer: raw['Loan Officer'] || '-',
      client: raw['Client'] || '',
      clientNo: raw['Client No'] || '',
      loanAccount: raw['Loan Account'] || '',
      product: raw['Product'] || '',
      type: raw['Type'] || '',
      amount: Number(raw['Amount'] ?? 0),
      principal: Number(raw['Principal'] ?? 0),
      interest: Number(raw['Interest'] ?? 0),
      charges: Number(raw['Fees'] ?? 0) + Number(raw['Penalties'] ?? 0),
      paymentType: raw['Payment Type'] || 'Not recorded',
      receiptNo: raw['Receipt No'] || '',
      postedBy: raw['Posted By'] || '',
      loanId: raw['Loan Id'],
      clientId: raw['Client Id'],
      raw
    };
  }

  private summariseDue(rows: DueRow[]) {
    const summary = this.emptyDueSummary();
    const loans = new Set<number>();
    rows.forEach((row) => {
      loans.add(row.loanId);
      summary.totalDue += row.totalDue;
      summary.paid += row.paid;
      summary.outstanding += row.outstanding;
      summary.byStatus[row.status] = (summary.byStatus[row.status] || 0) + 1;
    });
    summary.instalments = rows.length;
    summary.loans = loans.size;
    return summary;
  }

  private summariseRepayments(rows: RepaymentRow[]) {
    const summary = this.emptyRepaymentSummary();
    const byType = new Map<string, { type: string; count: number; amount: number }>();
    rows.forEach((row) => {
      summary.count += 1;
      summary.amount += row.amount;
      summary.principal += row.principal;
      summary.interestAndCharges += row.interest + row.charges;
      const entry = byType.get(row.paymentType) || { type: row.paymentType, count: 0, amount: 0 };
      entry.count += 1;
      entry.amount += row.amount;
      byType.set(row.paymentType, entry);
    });
    summary.byPaymentType = Array.from(byType.values()).sort((a, b) => b.amount - a.amount);
    return summary;
  }

  private emptyDueSummary() {
    return { instalments: 0, loans: 0, totalDue: 0, paid: 0, outstanding: 0, byStatus: {} as Record<string, number> };
  }

  private emptyRepaymentSummary() {
    return {
      count: 0,
      amount: 0,
      principal: 0,
      interestAndCharges: 0,
      byPaymentType: [] as { type: string; count: number; amount: number }[]
    };
  }

  private errorKey(error: HttpErrorResponse): string {
    return error?.status === 403
      ? 'labels.text.You do not have permission to view this list'
      : 'labels.text.This list could not be loaded';
  }

  /**
   * Keeps date and tab in the address bar (so a refresh or a copied link reopens the same view) without a router
   * navigation: ReportsComponent turns route reuse off app-wide, so navigating would rebuild this page and drop
   * the search and officer filters on every date change.
   */
  private syncUrl() {
    const queryParams = {
      date: this.isoDate(this.dateControl.value),
      view: this.tabIndex === 1 ? 'repayments' : 'due'
    };
    this.location.replaceState(
      this.router.serializeUrl(this.router.createUrlTree([], { relativeTo: this.route, queryParams }))
    );
  }

  /** Fineract returns dates as [yyyy, M, d] and timestamps as [yyyy, M, d, h, m, s, nanos]. */
  private toDate(value: any): Date | null {
    if (Array.isArray(value) && value.length >= 3) {
      return new Date(value[0], value[1] - 1, value[2], value[3] || 0, value[4] || 0, value[5] || 0);
    }
    if (typeof value === 'string' && value) {
      const parsed = new Date(value.replace(' ', 'T'));
      return isNaN(parsed.getTime()) ? null : parsed;
    }
    return null;
  }

  private parseIsoDate(value: string | null): Date | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
    return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
  }

  private isoDate(date: Date): string {
    if (!(date instanceof Date) || isNaN(date.getTime())) {
      return '';
    }
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  /** Writes the report rows (all report columns except internal ids) to an .xlsx download. */
  private async exportToXlsx(title: string, rows: Record<string, any>[]): Promise<void> {
    if (!rows.length) {
      return;
    }
    const columns = Object.keys(rows[0]).filter((key) => !/ Id$/.test(key));
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('report');
    worksheet.addRow(columns).font = { bold: true };
    rows.forEach((row) =>
      worksheet.addRow(
        columns.map((key) => {
          const value = row[key];
          if (Array.isArray(value)) {
            const date = this.toDate(value);
            return value.length > 3 ? date : this.isoDate(date);
          }
          return value;
        })
      )
    );
    worksheet.views = [{ state: 'frozen', ySplit: 1 }];
    worksheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
    worksheet.columns.forEach((column, i) => (column.width = Math.max(12, Math.min(40, columns[i].length + 4))));

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${title}.xlsx`;
    document.body.appendChild(anchor);
    anchor.click();
    setTimeout(() => {
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
    }, 0);
  }
}
