import {
  Component,
  OnInit,
  OnDestroy,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  inject
} from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';

import { ProductionTotalsReportsService } from './production-totals-reports.service';
import { ProductionTotalsRow, ViewMode } from '../models';

@Component({
  selector: 'app-production-totals-reports',
  standalone: true,
  imports: [RouterModule,CommonModule, FormsModule],
  templateUrl: './production-totals-reports.component.html',
  styleUrls: ['./production-totals-reports.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProductionTotalsReportsComponent implements OnInit, OnDestroy {

  viewMode: ViewMode = 'DAY';

  fromDate!: string;
  toDate!: string;
  year!: number;

  sku = 'ALL';
  shift = 'ALL';

  data: ProductionTotalsRow[] = [];
  loading = false;
  errorMessage = '';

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

    // 🔥 LOAD IMMEDIATELY
    this.loadData();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadData(): void {
    this.loading = true;
    this.errorMessage = '';
    this.data = [];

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
        this.data = rows ?? [];
        if (!this.data.length) {
          this.errorMessage = 'No data available';
        }
        this.loading = false;
        this.cdr.markForCheck(); // 🔥 REQUIRED
      },
      error: err => {
        this.errorMessage = err;
        this.loading = false;
        this.cdr.markForCheck(); // 🔥 REQUIRED
      }
    });
  }
}
