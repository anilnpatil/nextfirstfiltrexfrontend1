import { Component, OnInit, OnDestroy, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProductionReportService } from './production-report.service';
import {
  ProductionReportRow,
  ProductionReportViewRow,
  SummaryDateBlock,  
} from '../models';
import { Subject } from 'rxjs';
import { ErrorService } from '../../../../core/services/error.service';

type ViewType = 'DAY' | 'WEEK' | 'MONTH';

@Component({
  selector: 'app-view-production-report',
  standalone: true,
  imports: [CommonModule, FormsModule ],
  templateUrl: './production-report.component.html',
  styleUrl: './production-report.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProductionReportComponent implements OnInit, OnDestroy {

  from!: string;
  to!: string;

  sku = 'ALL';
  shift = 'ALL';
  view: ViewType = 'DAY';  
  mode: 'TABLE' | 'SUMMARY' = 'SUMMARY';

  summaryData: SummaryDateBlock[] = [];
  rawData: ProductionReportRow[] = [];
  viewData: ProductionReportViewRow[] = [];
  
  skuOptions: string[] = [];
  loading = false;
  hasError = false;
  errorMessage = '';

  private destroy$ = new Subject<void>();
  private service = inject(ProductionReportService);
  private cdr = inject(ChangeDetectorRef);
  private errorService = inject(ErrorService);

  ngOnInit(): void {
    const today = new Date().toISOString().slice(0, 10);
    this.from = today;
    this.to = today;
    this.load();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  load(): void {
    const shiftParam = this.shift === 'ALL' ? null : Number(this.shift);

    this.loading = true;
    this.hasError = false;
    this.errorMessage = '';
    this.service.fetch(this.from, this.to, this.sku, shiftParam).subscribe({
      next: data => {
        this.rawData = data ?? [];
        this.skuOptions = [...new Set(this.rawData.map(r => r.sku))];
        this.aggregate();
        this.buildSummary();
        this.loading = false;
        this.hasError = false;
        this.errorService.clearError();
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Production report error:', error);
        this.loading = false;
        this.hasError = true;
        this.errorMessage = this.errorService.handleBackendError(error);
        this.errorService.setError(
          this.errorMessage,
          'Unable to load production report. Please try again.'
        );
        this.cdr.markForCheck();
      }
    });
  }

  aggregate(): void {
    if (this.view === 'DAY') {
      this.viewData = this.rawData.map(r => ({
        key: r.date,
        sku: r.sku,
        shift: r.shift,
        totalCount: r.totalCount,
        okCount: r.okCount,
        notOkCount: r.notOkCount
      }));
      return;
    }

    const map = new Map<string, ProductionReportViewRow>();

    for (const r of this.rawData) {
      const d = new Date(r.date);
      const key =
        this.view === 'WEEK'
          ? `${d.getFullYear()}-W${this.getISOWeek(d)}`
          : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

      const gk = `${key}_${r.sku}_${r.shift}`;

      if (!map.has(gk)) {
        map.set(gk, { key, sku: r.sku, shift: r.shift, totalCount: 0, okCount: 0, notOkCount: 0 });
      }

      const agg = map.get(gk)!;
      agg.totalCount += r.totalCount;
      agg.okCount += r.okCount;
      agg.notOkCount += r.notOkCount;
    }

    this.viewData = Array.from(map.values());
  }

  buildSummary(): void {
    const map = new Map<string, SummaryDateBlock>();

    for (const r of this.rawData) {

      const key = this.getSummaryKey(r.date);

      if (!map.has(key)) {
        map.set(key, {
          date: key,
          total: 0,
          ok: 0,
          notOk: 0,
          skus: []
        });
      }

      const dateBlock = map.get(key)!;

      dateBlock.total += r.totalCount;
      dateBlock.ok += r.okCount;
      dateBlock.notOk += r.notOkCount;

      let skuRow = dateBlock.skus.find(s => s.sku === r.sku);
      if (!skuRow) {
        skuRow = { sku: r.sku, shifts: {} };
        dateBlock.skus.push(skuRow);
      }

      if (!skuRow.shifts[r.shift]) {
        skuRow.shifts[r.shift] = { total: 0, ok: 0, notOk: 0 };
      }

      skuRow.shifts[r.shift].total += r.totalCount;
      skuRow.shifts[r.shift].ok += r.okCount;
      skuRow.shifts[r.shift].notOk += r.notOkCount;
    }

    this.summaryData = Array.from(map.values());
  }

  private getSummaryKey(dateStr: string): string {
    const d = new Date(dateStr);

    if (this.view === 'DAY') {
      return dateStr;
    }

    if (this.view === 'WEEK') {
      return `${d.getFullYear()}-W${this.getISOWeek(d)}`;
    }

    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  private getISOWeek(date: Date): number {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(),0,1));
    return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  }
}

