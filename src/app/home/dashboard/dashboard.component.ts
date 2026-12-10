/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Angular Imports */
import { Component, OnInit, inject } from '@angular/core';
import { UntypedFormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { activities } from '../activities';

/** Custom Services */
import { AuthenticationService } from 'app/core/authentication/authentication.service';
import { HomeService } from '../home.service';

/** Imports */
import { MatAutocompleteTrigger, MatAutocomplete, MatOption } from '@angular/material/autocomplete';
import { AsyncPipe } from '@angular/common';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { MatTooltip } from '@angular/material/tooltip';
import { ClientTrendsBarComponent } from './client-trends-bar/client-trends-bar.component';
import { LoanAgeingTableComponent } from './loan-ageing-table/loan-ageing-table.component';
import { AmountDisbursedPieComponent } from './amount-disbursed-pie/amount-disbursed-pie.component';
import { AmountCollectedPieComponent } from './amount-collected-pie/amount-collected-pie.component';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';

/**
 * Dashboard component.
 */
@Component({
  selector: 'mifosx-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    MatAutocompleteTrigger,
    MatAutocomplete,
    ClientTrendsBarComponent,
    LoanAgeingTableComponent,
    AmountDisbursedPieComponent,
    AmountCollectedPieComponent,
    AsyncPipe,
    FaIconComponent,
    MatTooltip
  ]
})
export class DashboardComponent implements OnInit {
  private router = inject(Router);
  private authService = inject(AuthenticationService);
  private homeService = inject(HomeService);

  username: string;
  userActivity: string[];
  recentActivities: string[];
  frequentActivities: string[];
  searchText: UntypedFormControl = new UntypedFormControl();
  filteredActivities: Observable<any[]>;
  allActivities: any[] = activities;

  /** Finance dashboard KPIs (BIM) sourced from the DashboardKpis report. */
  kpiData = {
    numberOfLoanClients: 0,
    activeLoanClients: 0,
    loanPortfolioBalance: 0,
    loansDueToday: 0,
    loansDueThisWeek: 0,
    loansInGoodStanding: 0,
    pastDueLoans: 0
  };
  kpiLoading = true;
  kpiError = false;

  constructor() {
    try {
      const raw = localStorage.getItem('mifosXLocation');
      this.userActivity = (raw && raw !== 'undefined' ? JSON.parse(raw) : []) || [];
    } catch {
      this.userActivity = [];
    }
  }

  ngOnInit() {
    try {
      const credentials = this.authService.getCredentials();
      this.username = credentials?.username || '';
    } catch {
      this.username = '';
    }
    this.recentActivities = this.getRecentActivities();
    this.frequentActivities = this.getFrequentActivities();
    this.setFilteredActivities();
    this.loadKpis();
  }

  /** Loads the finance KPI summary from the DashboardKpis report. */
  loadKpis() {
    this.kpiLoading = true;
    this.kpiError = false;
    this.homeService.getDashboardKpis().subscribe({
      next: (response: any[]) => {
        const row = Array.isArray(response) && response.length ? response[0] : {};
        this.kpiData = {
          numberOfLoanClients: Number(row['Number of Loan Clients'] ?? 0),
          activeLoanClients: Number(row['Active Loan Clients'] ?? 0),
          loanPortfolioBalance: Number(row['Loan Portfolio Balance'] ?? 0),
          loansDueToday: Number(row['Loans Due Today'] ?? 0),
          loansDueThisWeek: Number(row['Loans Due This Week'] ?? 0),
          loansInGoodStanding: Number(row['Loans in Good Standing'] ?? 0),
          pastDueLoans: Number(row['Past Due Loans'] ?? 0)
        };
        this.kpiLoading = false;
      },
      error: () => {
        this.kpiError = true;
        this.kpiLoading = false;
      }
    });
  }

  getRecentActivities(): string[] {
    const reversed = [...this.userActivity].reverse();
    const unique: string[] = [];
    reversed.forEach((a: string) => {
      if (!unique.includes(a)) unique.push(a);
    });
    return unique
      .filter(
        (a: string) => ![
            '/',
            '/login',
            '/home',
            '/dashboard'
          ].includes(a)
      )
      .slice(0, 8);
  }

  getFrequentActivities(): string[] {
    const counts: Record<string, number> = {};
    this.userActivity.forEach((a: string) => {
      counts[a] = (counts[a] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([path]) => path)
      .filter(
        (a: string) => ![
            '/',
            '/login',
            '/home',
            '/dashboard'
          ].includes(a)
      )
      .slice(0, 8);
  }

  navigatetoActivity(activity: string) {
    this.router.navigateByUrl(activity);
  }

  setFilteredActivities() {
    this.filteredActivities = this.searchText.valueChanges.pipe(
      map((activity: any) => (typeof activity === 'string' ? activity : activity.activity)),
      map((activityName: string) => (activityName ? this.filterActivity(activityName) : this.allActivities))
    );
  }

  private filterActivity(activityName: string): any[] {
    const filterValue = activityName.toLowerCase();
    return this.allActivities.filter((activity) => activity.activity.toLowerCase().indexOf(filterValue) === 0);
  }
}
