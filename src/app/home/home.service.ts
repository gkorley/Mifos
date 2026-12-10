/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Angular Imports */
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';

/** rxjs Imports */
import { Observable } from 'rxjs';

/**
 * Home Service
 */
@Injectable({
  providedIn: 'root'
})
export class HomeService {
  private http = inject(HttpClient);

  /**
   * @param {number} officeId Office Id.
   * @returns {Observable<any>}
   */
  getCollectedAmount(officeId: number): Observable<any> {
    const httpParams = new HttpParams().set('R_officeId', officeId.toString()).set('genericResultSet', 'false');
    return this.http.get('/runreports/Demand Vs Collection', { params: httpParams });
  }

  /**
   * Fetches the BIM dashboard KPI summary (single-row Table report).
   * @returns {Observable<any>} Array with one object of KPI values.
   */
  getDashboardKpis(): Observable<any> {
    const httpParams = new HttpParams().set('genericResultSet', 'false');
    return this.http.get('/runreports/DashboardKpis', { params: httpParams });
  }

  /**
   * Fetches the loan ageing (PAR) analysis: one row per days-past-due bucket.
   * @returns {Observable<any>} Array of { Bucket, Loans, Outstanding }.
   */
  getLoanAgeingAnalysis(): Observable<any> {
    const httpParams = new HttpParams().set('genericResultSet', 'false');
    return this.http.get('/runreports/LoanAgeingAnalysis', { params: httpParams });
  }

  /**
   * Fetches every loan instalment due on a date (Table report "Loans Due By Date"), for all offices the user can see.
   * @param {string} date Date as yyyy-MM-dd.
   * @returns {Observable<any>} One object per instalment.
   */
  getLoansDueByDate(date: string): Observable<any> {
    return this.http.get('/runreports/Loans Due By Date', { params: this.singleDateParams(date) });
  }

  /**
   * Fetches every loan repayment received on a date (Table report "Loan Repayments By Date"), reversals excluded.
   * @param {string} date Date as yyyy-MM-dd.
   * @returns {Observable<any>} One object per repayment transaction.
   */
  getLoanRepaymentsByDate(date: string): Observable<any> {
    return this.http.get('/runreports/Loan Repayments By Date', { params: this.singleDateParams(date) });
  }

  /** From = To = date, head office (1) and below, all loan officers (-1). */
  private singleDateParams(date: string): HttpParams {
    return new HttpParams()
      .set('R_startDate', date)
      .set('R_endDate', date)
      .set('R_officeId', '1')
      .set('R_loanOfficerId', '-1')
      .set('locale', 'en')
      .set('dateFormat', 'yyyy-MM-dd')
      .set('genericResultSet', 'false');
  }

  /**
   * @param {number} officeId Office Id.
   * @returns {Observable<any>}
   */
  getDisbursedAmount(officeId: number): Observable<any> {
    const httpParams = new HttpParams().set('R_officeId', officeId.toString()).set('genericResultSet', 'false');
    return this.http.get('/runreports/Disbursal Vs Awaitingdisbursal', { params: httpParams });
  }

  /**
   * @param {number} officeId Office Id.
   * @returns {Observable<any>}
   */
  getClientTrendsByDay(officeId: number): Observable<any> {
    const httpParams = new HttpParams().set('R_officeId', officeId.toString()).set('genericResultSet', 'false');
    return this.http.get('/runreports/ClientTrendsByDay', { params: httpParams });
  }

  /**
   * @param {number} officeId Office Id.
   * @returns {Observable<any>}
   */
  getClientTrendsByWeek(officeId: number): Observable<any> {
    const httpParams = new HttpParams().set('R_officeId', officeId.toString()).set('genericResultSet', 'false');
    return this.http.get('/runreports/ClientTrendsByWeek', { params: httpParams });
  }

  /**
   * @param {number} officeId Office Id.
   * @returns {Observable<any>}
   */
  getClientTrendsByMonth(officeId: number): Observable<any> {
    const httpParams = new HttpParams().set('R_officeId', officeId.toString()).set('genericResultSet', 'false');
    return this.http.get('/runreports/ClientTrendsByMonth', { params: httpParams });
  }

  /**
   * @param {number} officeId Office Id.
   * @returns {Observable<any>}
   */
  getLoanTrendsByDay(officeId: number): Observable<any> {
    const httpParams = new HttpParams().set('R_officeId', officeId.toString()).set('genericResultSet', 'false');
    return this.http.get('/runreports/LoanTrendsByDay', { params: httpParams });
  }

  /**
   * @param {number} officeId Office Id.
   * @returns {Observable<any>}
   */
  getLoanTrendsByWeek(officeId: number): Observable<any> {
    const httpParams = new HttpParams().set('R_officeId', officeId.toString()).set('genericResultSet', 'false');
    return this.http.get('/runreports/LoanTrendsByWeek', { params: httpParams });
  }

  /**
   * @param {number} officeId Office Id.
   * @returns {Observable<any>}
   */
  getLoanTrendsByMonth(officeId: number): Observable<any> {
    const httpParams = new HttpParams().set('R_officeId', officeId.toString()).set('genericResultSet', 'false');
    return this.http.get('/runreports/LoanTrendsByMonth', { params: httpParams });
  }
}
