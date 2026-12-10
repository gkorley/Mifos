/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Angular Imports */
import { Component, OnInit, inject, DestroyRef } from '@angular/core';
import { UntypedFormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

/** rxjs Imports */
import { Observable, forkJoin, merge } from 'rxjs';

/** Custom Services */
import { HomeService } from '../../home.service';
import { ThemingService } from 'app/shared/theme-toggle/theming.service';

/** Charting Imports */
import { Dates } from 'app/core/utils/dates';
import { Chart, registerables } from 'chart.js';
import { MatCard, MatCardHeader, MatCardContent } from '@angular/material/card';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { NgStyle } from '@angular/common';
import { MatButtonToggleGroup, MatButtonToggle } from '@angular/material/button-toggle';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';

Chart.register(...registerables);

/**
 * Client Trends Bar Chart Component.
 */
@Component({
  selector: 'mifosx-client-trends-bar',
  templateUrl: './client-trends-bar.component.html',
  styleUrls: ['./client-trends-bar.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    MatCardHeader,
    FaIconComponent,
    NgStyle,
    MatButtonToggleGroup,
    MatButtonToggle
  ]
})
export class ClientTrendsBarComponent implements OnInit {
  private homeService = inject(HomeService);
  private route = inject(ActivatedRoute);
  private dateUtils = inject(Dates);
  private themingService = inject(ThemingService);
  private destroyRef = inject(DestroyRef);

  private currentTheme = 'light-theme';

  officeId = new UntypedFormControl();
  timescale = new UntypedFormControl();
  officeData: any;
  chart: any;
  hideOutput = true;

  constructor() {
    this.route.data.subscribe((data: { offices: any }) => {
      this.officeData = data.offices;
    });
  }

  ngOnInit() {
    this.officeId.patchValue(1, { emitEvent: false });
    this.timescale.patchValue('Day', { emitEvent: false });

    this.loadData(1, 'Day');

    merge(this.officeId.valueChanges, this.timescale.valueChanges)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadData(this.officeId.value, this.timescale.value);
      });

    this.themingService.theme.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((theme) => {
      this.currentTheme = theme;
      if (this.chart) {
        this.updateChartColors();
      }
    });
  }

  loadData(officeId: number, timescale: string) {
    let clientReq$: Observable<any>;
    let loanReq$: Observable<any>;

    switch (timescale) {
      case 'Week':
        clientReq$ = this.homeService.getClientTrendsByWeek(officeId);
        loanReq$ = this.homeService.getLoanTrendsByWeek(officeId);
        break;
      case 'Month':
        clientReq$ = this.homeService.getClientTrendsByMonth(officeId);
        loanReq$ = this.homeService.getLoanTrendsByMonth(officeId);
        break;
      default:
        clientReq$ = this.homeService.getClientTrendsByDay(officeId);
        loanReq$ = this.homeService.getLoanTrendsByDay(officeId);
    }

    const labels = this.getLabels(timescale);

    // cancelled on leaving the dashboard: a late answer would draw on a destroyed canvas (console error)
    forkJoin([
      clientReq$,
      loanReq$
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data: any[]) => {
          const clientCounts = this.getCounts(data[0], labels, timescale, 'client');
          const loanCounts = this.getCounts(data[1], labels, timescale, 'loan');
          this.setChart(labels, clientCounts, loanCounts);
          this.hideOutput = false;
        },
        error: () => {
          this.setChart(labels, Array(labels.length).fill(0), Array(labels.length).fill(0));
          this.hideOutput = false;
        }
      });
  }

  getLabels(timescale: string) {
    const date = new Date();
    const labelsArray: any[] = [];
    switch (timescale) {
      case 'Day':
        while (labelsArray.length < 12) {
          date.setDate(date.getDate() - 1);
          labelsArray.push(this.dateUtils.formatDate(date, 'd/M'));
        }
        break;
      case 'Week':
        const onejan = new Date(date.getFullYear(), 0, 1);
        while (labelsArray.length < 12) {
          date.setDate(date.getDate() - 7);
          const weekNumber = Math.ceil(((date.getTime() - onejan.getTime()) / 86400000 + onejan.getDay() + 1) / 7);
          labelsArray.push(weekNumber);
        }
        break;
      case 'Month':
        while (labelsArray.length < 12) {
          labelsArray.push(this.dateUtils.formatDate(date, 'MMMM'));
          date.setMonth(date.getMonth() - 1);
        }
        break;
    }
    return labelsArray.reverse();
  }

  getCounts(response: any[], labels: any[], timescale: string, type: string): number[] {
    let counts: number[] = [];
    switch (timescale) {
      case 'Day':
        labels.forEach((label: any) => {
          const day = response?.find((entry: any) => this.dateUtils.formatDate(entry.days, 'd/M') === label);
          counts = this.updateCount(day, counts, type);
        });
        break;
      case 'Week':
        labels.forEach((label: any) => {
          const week = response?.find((entry: any) => entry.Weeks === label);
          counts = this.updateCount(week, counts, type);
        });
        break;
      case 'Month':
        labels.forEach((label: any) => {
          const month = response?.find((entry: any) => entry.Months === label);
          counts = this.updateCount(month, counts, type);
        });
        break;
    }
    return counts;
  }

  updateCount(span: any, counts: any[], type: string): number[] {
    if (span) {
      counts.push(type === 'client' ? span.count : span.lcount);
    } else {
      counts.push(0);
    }
    return counts;
  }

  setChart(labels: any[], clientCounts: number[], loanCounts: number[]) {
    const legendColor = this.getLegendColor();

    if (!this.chart) {
      this.chart = new Chart('client-trends-bar', {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: 'New Clients',
              data: clientCounts,
              backgroundColor: 'rgba(32, 156, 238, 0.15)',
              borderColor: '#209cee',
              borderWidth: 2.5,
              pointBackgroundColor: '#209cee',
              pointRadius: 4,
              tension: 0.4,
              fill: true
            },
            {
              label: 'Loans Disbursed',
              data: loanCounts,
              backgroundColor: 'rgba(231, 76, 60, 0.1)',
              borderColor: '#e74c3c',
              borderWidth: 2.5,
              pointBackgroundColor: '#e74c3c',
              pointRadius: 4,
              tension: 0.4,
              fill: true
            }
          ]
        },
        options: {
          responsive: true,
          interaction: {
            mode: 'index',
            intersect: false
          },
          plugins: {
            legend: {
              labels: {
                color: legendColor,
                usePointStyle: true,
                padding: 20
              }
            },
            tooltip: {
              backgroundColor: 'rgba(30, 40, 55, 0.92)',
              padding: 12,
              titleColor: '#ffffff',
              bodyColor: '#d0dbe8'
            }
          },
          scales: {
            x: {
              grid: { color: 'rgba(0,0,0,0.05)' },
              ticks: { color: legendColor }
            },
            y: {
              min: 0,
              grid: { color: 'rgba(0,0,0,0.05)' },
              ticks: { color: legendColor },
              title: {
                display: true,
                text: 'Count',
                color: '#1074b9'
              }
            }
          }
        }
      });
    } else {
      this.chart.data.labels = labels;
      this.chart.data.datasets[0].data = clientCounts;
      this.chart.data.datasets[1].data = loanCounts;
      this.chart.update();
    }
  }

  private getLegendColor(): string {
    return this.currentTheme === 'dark-theme' ? '#d0dbe8' : '#555';
  }

  updateChartColors() {
    const legendColor = this.getLegendColor();
    if (this.chart?.options?.plugins?.legend?.labels) {
      this.chart.options.plugins.legend.labels.color = legendColor;
      this.chart.options.scales.x.ticks.color = legendColor;
      this.chart.options.scales.y.ticks.color = legendColor;
      this.chart.update();
    }
  }
}
