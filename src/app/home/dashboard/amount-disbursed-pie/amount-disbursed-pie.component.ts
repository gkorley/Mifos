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

/** Custom Services */
import { HomeService } from '../../home.service';
import { ThemingService } from 'app/shared/theme-toggle/theming.service';

/** Charting Imports */
import { Chart, registerables } from 'chart.js';
import { MatCard, MatCardHeader, MatCardContent } from '@angular/material/card';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { NgStyle } from '@angular/common';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';

Chart.register(...registerables);

/**
 * Amount Disbursed Pie Chart Component
 */
@Component({
  selector: 'mifosx-amount-disbursed-pie',
  templateUrl: './amount-disbursed-pie.component.html',
  styleUrls: ['./amount-disbursed-pie.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    MatCardHeader,
    FaIconComponent,
    NgStyle
  ]
})
export class AmountDisbursedPieComponent implements OnInit {
  private homeService = inject(HomeService);
  private route = inject(ActivatedRoute);
  private themingService = inject(ThemingService);
  private destroyRef = inject(DestroyRef);

  private currentTheme = 'light-theme';

  officeId = new UntypedFormControl();
  officeData: any;
  chart: any;
  hideOutput = true;
  showFallback = false;

  constructor() {
    this.route.data.subscribe((data: { offices: any }) => {
      this.officeData = data.offices;
    });
  }

  ngOnInit() {
    this.officeId.patchValue(1, { emitEvent: false });

    this.loadData(1);

    this.officeId.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value: number) => {
      this.loadData(value);
    });

    this.themingService.theme.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((theme) => {
      this.currentTheme = theme;
      if (this.chart) {
        this.updateChartColors();
      }
    });
  }

  loadData(officeId: number) {
    // cancelled on leaving the dashboard: a late answer would draw on a destroyed canvas (console error)
    this.homeService
      .getDisbursedAmount(officeId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response: any) => {
          if (!response?.[0]) {
            this.showFallback = true;
            this.hideOutput = true;
            return;
          }
          const data = Object.entries(response[0]).map((entry) => entry[1]) as number[];
          if (data[0] === 0 && data[1] === 0) {
            this.showFallback = true;
            this.hideOutput = true;
          } else {
            this.setChart(data);
            this.showFallback = false;
            this.hideOutput = false;
          }
        },
        error: () => {
          this.showFallback = true;
          this.hideOutput = true;
        }
      });
  }

  setChart(data: any) {
    const legendColor = this.getLegendColor();

    if (!this.chart) {
      this.chart = new Chart('disbursement-pie', {
        type: 'doughnut',
        data: {
          labels: [
            'Pending',
            'Disbursed'
          ],
          datasets: [
            {
              backgroundColor: [
                '#f39c12',
                '#27ae60'
              ],
              borderWidth: 0,
              data
            }
          ]
        },
        options: {
          cutout: '65%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                color: legendColor,
                usePointStyle: true,
                padding: 16
              }
            },
            tooltip: {
              backgroundColor: 'rgba(30, 40, 55, 0.92)',
              padding: 10
            }
          },
          layout: {
            padding: { top: 10, bottom: 15 }
          }
        }
      });
    } else {
      this.chart.data.datasets[0].data = data;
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
      this.chart.update();
    }
  }
}
