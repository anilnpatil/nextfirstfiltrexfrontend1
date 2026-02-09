import {
  Component,
  OnInit,
  OnDestroy,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Chart, ChartConfiguration } from 'chart.js';
import { Subject, takeUntil } from 'rxjs';

import { ProductionTotalsReportsService } from '../production-totals-reports/production-totals-reports.service';
import { ProductionTotalsRow, ViewMode } from '../models';

@Component({
  selector: 'app-production-trend-chart',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './production-trend-chart.component.html',
  styleUrls: ['./production-trend-chart.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProductionTrendChartComponent implements OnInit, OnDestroy {

  viewMode: ViewMode = 'DAY';

  fromDate!: string;
  toDate!: string;
  year!: number;

  sku = 'ALL';
  shift = 'ALL';

  loading = false;
  errorMessage: string | null = null;
  private chart?: Chart;
  private destroy$ = new Subject<void>();

  constructor(
    private service: ProductionTotalsReportsService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const today = new Date().toISOString().slice(0, 10);
    this.fromDate = today;
    this.toDate = today;
    this.year = new Date().getFullYear();

    this.loadChart();
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadChart(): void {
    this.loading = true;
    this.errorMessage = null;

    this.service.fetchTotals(this.viewMode, {
      fromDate: this.fromDate,
      toDate: this.toDate,
      year: this.year,
      sku: this.sku || 'ALL',
      shift: this.shift || 'ALL'
    })
    .pipe(takeUntil(this.destroy$))
    .subscribe({
      next: rows => {
        this.buildChart(rows || []);
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.loading = false;
        // show friendly error to the user when service throws
        // prefer server-provided message when available
        // eslint-disable-next-line no-console
        console.error('Failed to load production totals', err);
        this.errorMessage = err?.message ?? 'Failed to load production data. Please try again.';
        this.cdr.markForCheck();
      }
    });
  }

  private buildChart(rows: ProductionTotalsRow[]): void {
    const labels = rows.map(r => r.periodKey);

    const totalCounts = rows.map(r => r.totalCount);
    const okCounts = rows.map(r => r.okCount);
    const notOkCounts = rows.map(r => r.notOkCount);

    // 🔥 percentage maps (index-based)
    const okPerc = rows.map(r =>
      r.totalCount ? +(r.okCount / r.totalCount * 100).toFixed(1) : 0
    );

    const notOkPerc = rows.map(r =>
      r.totalCount ? +(r.notOkCount / r.totalCount * 100).toFixed(1) : 0
    );

    this.chart?.destroy();

    const config: ChartConfiguration<'bar'> = {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Total',
            data: totalCounts,
            backgroundColor: '#facc15'
          },
          {
            label: 'OK',
            data: okCounts,
            backgroundColor: '#22c55e'
          },
          {
            label: 'NOT OK',
            data: notOkCounts,
            backgroundColor: '#ef4444'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const index = ctx.dataIndex;
                const label = ctx.dataset.label;
                const value = ctx.parsed.y;

                if (label === 'OK') {
                  return `OK: ${value} (${okPerc[index]}%)`;
                }

                if (label === 'NOT OK') {
                  return `NOT OK: ${value} (${notOkPerc[index]}%)`;
                }

                return `Total: ${value} (100%)`;
              }
            }
          },
          legend: {
            position: 'top'
          }
        },
        scales: {
          x: {
            title: {
              display: true,
              text:
                this.viewMode === 'DAY'
                  ? 'Date'
                  : this.viewMode === 'WEEK'
                  ? 'Week'
                  : 'Month'
            }
          },
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: 'Production Count'
            }
          }
        }
      }
    };

    this.chart = new Chart('productionTrendChart', config);
  }
}
