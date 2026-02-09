import {
  Component,
  ChangeDetectionStrategy,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
  inject
} from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil } from 'rxjs';

import {
  FiltrexApiService,
  LiveData,
  PagedResponse
} from '../../filtrex-api.service';
import { ErrorService } from '../../../../core/services/error.service';
import { ReportFullscreenService } from '../../../../core/services/report-fullscreen.service';

@Component({
  selector: 'app-view-report',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './view-report.component.html',
  styleUrls: ['./view-report.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ViewReportComponent implements OnInit, OnDestroy {

  form!: FormGroup;

  data: LiveData[] = [];
  loading = false;
  hasError = false;
  errorMessage = '';

  /** Pagination */
  page = 0;
  size = 50;
  totalElements = 0;
  totalPages = 0;

  private destroy$ = new Subject<void>();
  private fb = inject(FormBuilder);
  private api = inject(FiltrexApiService);
  private cdr = inject(ChangeDetectorRef);
  private errorService = inject(ErrorService);
  private reportFullscreenService = inject(ReportFullscreenService);
  isReportFullscreen = this.reportFullscreenService.isFullscreen;

  ngOnInit(): void {
    this.reportFullscreenService.setFullscreen(true);

    const today = this.formatDate(new Date());
    this.form = this.fb.group({
      startDate: [today],
      endDate: [today],
      shift: ['ALL'],
      sku: ['ALL']
    });

    // Load today's data
    this.fetchData(true);
  }

  ngOnDestroy(): void {
    this.reportFullscreenService.setFullscreen(false);
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** Apply filters */
  apply(): void {
    this.page = 0;
    this.fetchData(true);
  }

  /** Previous page */
  prev(): void {
    if (this.page > 0) {
      this.page--;
      this.fetchData(true);
    }
  }

  /** Next page */
  next(): void {
    if (this.page < this.totalPages - 1) {
      this.page++;
      this.fetchData(true);
    }
  }

  /** Core loader */
  private fetchData(reset: boolean): void {
    this.loading = true;
    this.hasError = false;
    this.errorMessage = '';

    const startDate = this.form.get('startDate')!.value;
    const endDate   = this.form.get('endDate')!.value;
    const shift     = this.form.get('shift')!.value;
    const sku       = this.form.get('sku')!.value;

    const start = startDate || endDate;
    const end   = endDate || startDate;
    const shiftValue = shift === 'ALL' ? undefined : Number(shift);
    const skuValue = sku === 'ALL' ? undefined : String(sku);

    this.api
      .getPagedReportByDateRange(
        start,
        end,
        this.page,
        this.size,
        shiftValue,
        skuValue
      )
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: PagedResponse<LiveData>) => {
          this.page = res.number;
          this.totalPages = res.totalPages;
          this.totalElements = res.totalElements;
          this.data = reset
            ? res.content
            : [...this.data, ...res.content];

          this.loading = false;
          this.hasError = false;
          this.errorMessage = '';
          this.errorService.clearError();
          this.cdr.markForCheck();
        },
        error: (err) => {
          console.error('Report fetch error', err);
          this.data = [];
          this.loading = false;
          this.hasError = true;
          this.errorMessage = this.errorService.handleBackendError(err);
          this.errorService.setError(
            this.errorMessage,
            'Unable to load report data. Please try again or adjust your filters.'
          );
          this.cdr.markForCheck();
        }
      });
  }

  retryLoad(): void {
    this.hasError = false;
    this.errorMessage = '';
    this.errorService.clearError();
    this.fetchData(true);
  }

  /** Date helper */
  private formatDate(date: Date): string {
    return date.toISOString().split('T')[0];
  }
}

