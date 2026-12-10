/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Angular Imports */
import { Component, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { UntypedFormGroup, UntypedFormBuilder, Validators, UntypedFormArray } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import {
  MatDialog,
  MatDialogRef,
  MatDialogTitle,
  MatDialogContent,
  MatDialogActions,
  MatDialogClose
} from '@angular/material/dialog';
import { MatAutocomplete, MatAutocompleteTrigger, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatIconButton } from '@angular/material/button';
import { MatTooltip } from '@angular/material/tooltip';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { CdkTextareaAutosize } from '@angular/cdk/text-field';

/** Custom Services */
import { AccountingService } from '../accounting.service';
import { SettingsService } from 'app/settings/settings.service';
import { AuthenticationService } from 'app/core/authentication/authentication.service';
import { Dates } from 'app/core/utils/dates';
import { GLAccount } from 'app/shared/models/general.model';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';

/** Most GL accounts offered in the account search list at once. */
const MAX_ACCOUNT_OPTIONS = 50;

/** One pasted spreadsheet row, read into a journal line. */
interface PastedLine {
  account: GLAccount | string;
  sourceName: string;
  debit: string;
  credit: string;
}

/**
 * Create Multi-line Journal Entry component.
 *
 * One balanced journal entry with any number of debit and credit lines,
 * typed in a grid or pasted from Excel (Code, Name, Debit, Credit).
 * All lines post as one transaction.
 */
@Component({
  selector: 'mifosx-create-multi-journal-entry',
  templateUrl: './create-multi-journal-entry.component.html',
  styleUrls: ['./create-multi-journal-entry.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    MatAutocomplete,
    MatAutocompleteTrigger,
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatDialogClose,
    MatIconButton,
    MatTooltip,
    FaIconComponent,
    CdkTextareaAutosize
  ]
})
export class CreateMultiJournalEntryComponent implements OnInit {
  private formBuilder = inject(UntypedFormBuilder);
  private accountingService = inject(AccountingService);
  private settingsService = inject(SettingsService);
  private authenticationService = inject(AuthenticationService);
  private dateUtils = inject(Dates);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private dialog = inject(MatDialog);

  /** Minimum transaction date allowed. */
  minDate = new Date(2000, 0, 1);
  /** Maximum transaction date allowed. */
  maxDate = new Date();
  /** Journal entry form: header fields and the lines. */
  journalEntryForm: UntypedFormGroup;
  /** Office data. */
  officeData: any;
  /** Currency data. */
  currencyData: any;
  /** Payment type data. */
  paymentTypeData: any;
  /** Postable GL accounts (detail, enabled, manual entries allowed). */
  glAccountData: GLAccount[] = [];
  /** Accounts offered in the open account search list. */
  filteredAccounts: GLAccount[] = [];
  /** Result of the last paste, shown above the grid. */
  pasteSummary = '';
  /** True while the entry is being posted. */
  submitting = false;

  /** GL accounts by code and by name, both lower case. */
  private accountsByCode = new Map<string, GLAccount>();
  private accountsByName = new Map<string, GLAccount>();

  /* Template for the confirmation dialog */
  @ViewChild('confirmTemplate') confirmTemplate: TemplateRef<any>;

  constructor() {
    this.route.data.subscribe((data: { offices: any; currencies: any; paymentTypes: any; glAccounts: GLAccount[] }) => {
      this.officeData = data.offices;
      this.currencyData = data.currencies.selectedCurrencyOptions;
      this.paymentTypeData = data.paymentTypes;
      this.glAccountData = (data.glAccounts || [])
        .slice()
        .sort((a: GLAccount, b: GLAccount) => a.glCode.localeCompare(b.glCode));
      this.glAccountData.forEach((account: GLAccount) => {
        this.accountsByCode.set(account.glCode.trim().toLowerCase(), account);
        this.accountsByName.set(account.name.trim().toLowerCase(), account);
      });
    });
  }

  ngOnInit() {
    this.maxDate = this.settingsService.businessDate;
    this.journalEntryForm = this.formBuilder.group({
      officeId: [
        this.defaultOfficeId(),
        Validators.required
      ],
      currencyCode: [
        this.currencyData?.length === 1 ? this.currencyData[0].code : '',
        Validators.required
      ],
      transactionDate: [
        '',
        Validators.required
      ],
      referenceNumber: [''],
      paymentTypeId: [''],
      receiptNumber: [''],
      checkNumber: [''],
      comments: [''],
      lines: this.formBuilder.array([])
    });
    this.addLines(4);
  }

  /** Journal lines. */
  get lines(): UntypedFormArray {
    return this.journalEntryForm.get('lines') as UntypedFormArray;
  }

  /** The only office, or else the user's own office. */
  private defaultOfficeId(): number | string {
    if (this.officeData?.length === 1) {
      return this.officeData[0].id;
    }
    const officeId = this.authenticationService.getCredentials()?.officeId;
    return this.officeData?.some((office: any) => office.id === officeId) ? officeId : '';
  }

  private createLine(line?: PastedLine): UntypedFormGroup {
    const group = this.formBuilder.group({
      account: [line ? line.account : ''],
      sourceName: [line ? line.sourceName : ''],
      debit: [line ? line.debit : ''],
      credit: [line ? line.credit : ''],
      comments: ['']
    });
    if (line) {
      group.markAllAsTouched();
    }
    return group;
  }

  /**
   * Adds blank lines at the end of the grid.
   * @param {number} count Number of lines to add.
   */
  addLines(count = 1) {
    for (let i = 0; i < count; i++) {
      this.lines.push(this.createLine());
    }
  }

  removeLine(index: number) {
    this.lines.removeAt(index);
    if (this.lines.length === 0) {
      this.addLines(1);
    }
  }

  clearLines() {
    this.lines.clear();
    this.pasteSummary = '';
    this.addLines(4);
  }

  /** Shows an account as "code · name" in the account box. */
  displayAccount(account: GLAccount | string): string {
    if (!account) {
      return '';
    }
    return typeof account === 'string' ? account : `${account.glCode} · ${account.name}`;
  }

  /**
   * Refreshes the account search list for the line being typed in.
   * @param {number} index Line index.
   */
  filterAccounts(index: number) {
    const value = this.lines.at(index).get('account').value;
    const search = (typeof value === 'string' ? value : '').trim().toLowerCase();
    const matches = search
      ? this.glAccountData.filter(
          (account: GLAccount) =>
            account.glCode.toLowerCase().startsWith(search) || account.name.toLowerCase().indexOf(search) >= 0
        )
      : this.glAccountData;
    this.filteredAccounts = matches.slice(0, MAX_ACCOUNT_OPTIONS);
  }

  onAccountSelected(index: number, event: MatAutocompleteSelectedEvent) {
    this.lines.at(index).patchValue({ account: event.option.value, sourceName: '' });
  }

  /**
   * Resolves a typed GL code or name to the account when the box loses focus.
   * @param {number} index Line index.
   */
  resolveTypedAccount(index: number) {
    const control = this.lines.at(index).get('account');
    if (typeof control.value === 'string' && control.value.trim()) {
      const account = this.findAccount(control.value);
      if (account) {
        control.setValue(account);
      }
    }
  }

  private findAccount(text: string): GLAccount | undefined {
    const key = (text || '').trim().toLowerCase();
    if (!key) {
      return undefined;
    }
    return this.accountsByCode.get(key) || this.accountsByName.get(key);
  }

  /**
   * Fills lines from cells copied in Excel, starting at the line pasted into.
   * A single value is left to paste normally.
   * @param {ClipboardEvent} event Paste event.
   * @param {number} index Line pasted into.
   */
  onPaste(event: ClipboardEvent, index: number) {
    const text = event.clipboardData?.getData('text/plain') || '';
    if (!/[\t\n]/.test(text.replace(/\r?\n$/, ''))) {
      return;
    }
    event.preventDefault();
    const { lines, skipped } = this.parsePastedRows(text);
    lines.forEach((line: PastedLine, offset: number) => {
      const row = index + offset;
      if (row < this.lines.length) {
        this.lines.setControl(row, this.createLine(line));
      } else {
        this.lines.push(this.createLine(line));
      }
    });
    if (this.lines.length === 0 || !this.isBlank(this.lines.length - 1)) {
      this.addLines(1);
    }
    const unmatched = lines.filter((line: PastedLine) => typeof line.account === 'string').length;
    this.pasteSummary =
      `${lines.length} line(s) read` +
      (skipped ? `, ${skipped} row(s) skipped (headings, totals or blank)` : '') +
      (unmatched ? `, ${unmatched} GL code(s) not found` : '') +
      '.';
  }

  /**
   * Reads copied rows. Each row is code (or name), then debit and credit in the
   * last two cells; a heading row with DR/Debit and CR/Credit sets the columns.
   */
  private parsePastedRows(text: string): { lines: PastedLine[]; skipped: number } {
    const rows = text
      .replace(/\r/g, '')
      .replace(/\n$/, '')
      .split('\n')
      .map((row: string) => row.split('\t').map((cell: string) => cell.trim()));
    const lines: PastedLine[] = [];
    let skipped = 0;
    let debitColumn = -1;
    let creditColumn = -1;
    for (const cells of rows) {
      if (cells.every((cell: string) => cell === '')) {
        skipped++;
        continue;
      }
      const heading = cells.findIndex((cell: string) => /^(dr|debit|debits)$/i.test(cell));
      const headingCredit = cells.findIndex((cell: string) => /^(cr|credit|credits)$/i.test(cell));
      if (heading >= 0 && headingCredit >= 0) {
        debitColumn = heading;
        creditColumn = headingCredit;
        skipped++;
        continue;
      }
      const debitAt = debitColumn >= 0 ? debitColumn : cells.length - 2;
      const creditAt = creditColumn >= 0 ? creditColumn : cells.length - 1;
      const textCells = cells.filter((cell: string, i: number) => i !== debitAt && i !== creditAt && cell !== '');
      const debit = debitAt >= 0 ? cells[debitAt] || '' : '';
      const credit = creditAt >= 0 ? cells[creditAt] || '' : '';
      let account: GLAccount | string;
      for (const cell of textCells) {
        account = this.findAccount(cell);
        if (account) {
          break;
        }
      }
      const sourceName = textCells.find((cell: string) => this.findAccount(cell) !== account && !/^\d+$/.test(cell));
      if (!account) {
        const isTotal = textCells.some((cell: string) => /total/i.test(cell));
        if (isTotal || textCells.length === 0 || (!debit && !credit)) {
          skipped++;
          continue;
        }
        account = textCells[0];
      }
      lines.push({ account, sourceName: sourceName || '', debit, credit });
    }
    return { lines, skipped };
  }

  /**
   * Reads an amount such as "25,430.81" into cents.
   * @returns {number|null} Cents, 0 when blank, null when not a valid amount.
   */
  private toCents(value: any): number | null {
    const text = String(value ?? '')
      .replace(/[,\s]/g, '')
      .trim();
    if (text === '') {
      return 0;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(text)) {
      return null;
    }
    const [
      whole,
      fraction = ''
    ] = text.split('.');
    return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  }

  /** True when a line has no account and no amounts (ignored on posting). */
  isBlank(index: number): boolean {
    const line = this.lines.at(index).value;
    const account = typeof line.account === 'string' ? line.account.trim() : line.account;
    return !account && !String(line.debit ?? '').trim() && !String(line.credit ?? '').trim();
  }

  /**
   * Problem with a line, or '' when it is fine or blank.
   * @param {number} index Line index.
   */
  lineError(index: number): string {
    if (this.isBlank(index)) {
      return '';
    }
    const line = this.lines.at(index).value;
    if (!line.account || typeof line.account === 'string') {
      return line.account
        ? `GL "${line.account}" is not a postable account (unknown code, header, disabled or no manual entries)`
        : 'Choose a GL account';
    }
    const debit = this.toCents(line.debit);
    const credit = this.toCents(line.credit);
    if (debit === null || credit === null) {
      return 'Amount must be a positive number with up to 2 decimals';
    }
    if (debit > 0 && credit > 0) {
      return 'Enter either a debit or a credit, not both';
    }
    if (debit === 0 && credit === 0) {
      return 'Enter a debit or a credit amount';
    }
    return '';
  }

  /** True when a line's problem should show: after it was left or pasted. */
  showError(index: number): boolean {
    return this.lines.at(index).touched && this.lineError(index) !== '';
  }

  /** Debit and credit totals in cents, over lines without problems. */
  get totals(): { debit: number; credit: number; difference: number; lineCount: number } {
    let debit = 0;
    let credit = 0;
    let lineCount = 0;
    this.lines.controls.forEach((control: any, index: number) => {
      if (this.isBlank(index) || this.lineError(index)) {
        return;
      }
      debit += this.toCents(control.value.debit);
      credit += this.toCents(control.value.credit);
      lineCount++;
    });
    return { debit, credit, difference: debit - credit, lineCount };
  }

  /** Lines that are filled in and have a problem. */
  get errorCount(): number {
    return this.lines.controls.filter((_: any, index: number) => this.lineError(index) !== '').length;
  }

  /** True when the entry can be posted. */
  get canSubmit(): boolean {
    const totals = this.totals;
    return (
      this.journalEntryForm.valid &&
      !this.submitting &&
      this.errorCount === 0 &&
      totals.debit > 0 &&
      totals.credit > 0 &&
      totals.difference === 0
    );
  }

  /** Cents as an amount for display. */
  toAmount(cents: number): number {
    return cents / 100;
  }

  /** Name of the selected office. */
  get officeName(): string {
    const officeId = this.journalEntryForm.value.officeId;
    return this.officeData?.find((office: any) => office.id === officeId)?.name || '';
  }

  /** Filled lines as debit and credit entries for the API. */
  private buildEntries(): { debits: any[]; credits: any[] } {
    const debits: any[] = [];
    const credits: any[] = [];
    this.lines.controls.forEach((control: any, index: number) => {
      if (this.isBlank(index)) {
        return;
      }
      const line = control.value;
      const debit = this.toCents(line.debit);
      const entry: any = {
        glAccountId: line.account.id,
        amount: this.toAmount(debit > 0 ? debit : this.toCents(line.credit))
      };
      if (line.comments?.trim()) {
        entry.comments = line.comments.trim();
      }
      (debit > 0 ? debits : credits).push(entry);
    });
    return { debits, credits };
  }

  /**
   * Asks for confirmation, then posts all lines as one journal entry and
   * shows the created transaction.
   */
  submit() {
    if (!this.canSubmit) {
      return;
    }
    const dialogRef: MatDialogRef<any> = this.dialog.open(this.confirmTemplate, { width: '28rem' });
    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.post();
      }
    });
  }

  private post() {
    const header = this.journalEntryForm.value;
    const journalEntry: any = {
      officeId: header.officeId,
      currencyCode: header.currencyCode,
      transactionDate: this.dateUtils.formatDate(header.transactionDate, this.settingsService.dateFormat),
      locale: this.settingsService.language.code,
      dateFormat: this.settingsService.dateFormat,
      ...this.buildEntries()
    };
    [
      'referenceNumber',
      'paymentTypeId',
      'receiptNumber',
      'checkNumber',
      'comments'
    ].forEach((field: string) => {
      const value = typeof header[field] === 'string' ? header[field].trim() : header[field];
      if (value) {
        journalEntry[field] = value;
      }
    });
    this.submitting = true;
    this.accountingService.createJournalEntry(journalEntry).subscribe({
      next: (response: any) => {
        this.router.navigate(
          [
            '../transactions/view',
            response.transactionId
          ],
          { relativeTo: this.route }
        );
      },
      error: () => {
        this.submitting = false;
      }
    });
  }
}
