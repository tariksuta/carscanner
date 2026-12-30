import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import {
  ImportJobDto,
  JOB_STATUS_LABELS,
  VehicleImportJobStatus,
  jobStatusVariant,
} from '../models/vehicle-import.model';
import { VehicleImportService } from '../services/vehicle-import.service';

@Component({
  selector: 'app-import-list-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, LucideAngularModule, StatusBadgeComponent, DatePipe],
  template: `
    <div class="cs-page">
      <header class="cs-page-head">
        <div>
          <h1 class="cs-page-title">Importi vozila</h1>
          <p class="cs-page-sub">Uvezi vozila sa svoje postojeće web stranice</p>
        </div>
        <div class="cs-head-actions">
          <button type="button" class="cs-btn-primary" (click)="startNew()">
            <lucide-icon name="plus" [size]="15" /> Novi import
          </button>
        </div>
      </header>

      @if (isLoading()) {
        <div class="cs-loading">Učitavanje…</div>
      } @else if (error()) {
        <div class="cs-error">{{ error() }}</div>
      } @else if (jobs().length === 0) {
        <div class="cs-empty">
          <lucide-icon name="cloud-upload" [size]="32" />
          <h3>Još uvijek niste pokrenuli import</h3>
          <p>Pokreni svoj prvi import zalijepivši URL stranice sa vozilima.</p>
          <button type="button" class="cs-btn-primary" (click)="startNew()">
            <lucide-icon name="plus" [size]="15" /> Pokreni prvi import
          </button>
        </div>
      } @else {
        <div class="cs-table-wrap">
          <table class="cs-table">
            <thead>
              <tr>
                <th>Izvor</th>
                <th>Status</th>
                <th class="num">Vozila</th>
                <th class="num">Importovano</th>
                <th class="num">Procjena</th>
                <th>Kreirano</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (job of jobs(); track job.id) {
                <tr (click)="openJob(job)" class="cs-row" [class.clickable]="isReviewable(job.status)">
                  <td class="cs-url" [title]="job.sourceUrl">{{ job.sourceUrl }}</td>
                  <td>
                    <app-status-badge
                      [label]="jobStatusLabel(job.status)"
                      [variant]="jobBadgeVariant(job.status)"
                    />
                  </td>
                  <td class="num">{{ job.totalItems }}</td>
                  <td class="num">{{ job.committedItems }}</td>
                  <td class="num">
                    @if (job.estimatedCost) {
                      \${{ job.estimatedCost | number: '1.2-2' }}
                    } @else {
                      —
                    }
                  </td>
                  <td>{{ job.createdAtUtc | date: 'dd.MM.yyyy HH:mm' }}</td>
                  <td class="actions">
                    @if (isReviewable(job.status)) {
                      <button type="button" class="cs-btn-ghost" (click)="openJob(job); $event.stopPropagation()">
                        Pregled
                      </button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .cs-page {
        padding: 28px;
        max-width: 1600px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 18px;
      }
      .cs-page-head {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
      }
      .cs-page-title {
        font-family: var(--font-display);
        font-size: 24px;
        font-weight: 700;
        color: var(--cs-text-primary);
        letter-spacing: -0.025em;
        margin: 0;
      }
      .cs-page-sub {
        font-size: 13px;
        color: var(--cs-text-tertiary);
        margin: 4px 0 0;
      }
      .cs-head-actions {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .cs-btn-primary {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 8px 14px;
        border-radius: 9px;
        background: var(--cs-accent);
        border: none;
        color: var(--cs-accent-ink);
        font-family: var(--font-text);
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      .cs-btn-ghost {
        background: transparent;
        border: 1px solid var(--cs-border);
        border-radius: 8px;
        padding: 6px 12px;
        color: var(--cs-text-primary);
        font-family: var(--font-text);
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      .cs-btn-ghost:hover {
        background: var(--cs-bg-2);
      }
      .cs-loading,
      .cs-error {
        padding: 48px;
        text-align: center;
        color: var(--cs-text-tertiary);
      }
      .cs-error {
        color: var(--cs-status-danger);
      }
      .cs-empty {
        padding: 64px 32px;
        text-align: center;
        background: var(--cs-bg-1);
        border: 1px dashed var(--cs-border);
        border-radius: 12px;
        color: var(--cs-text-tertiary);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
      }
      .cs-empty h3 {
        font-family: var(--font-display);
        font-size: 16px;
        color: var(--cs-text-primary);
        margin: 8px 0 0;
      }
      .cs-empty p {
        margin: 0 0 12px;
        font-size: 13px;
      }
      .cs-table-wrap {
        background: var(--cs-bg-1);
        border: 1px solid var(--cs-border);
        border-radius: 12px;
        overflow: hidden;
      }
      .cs-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 13px;
      }
      .cs-table th,
      .cs-table td {
        text-align: left;
        padding: 12px 14px;
        border-bottom: 1px solid var(--cs-border-subtle);
      }
      .cs-table th {
        background: var(--cs-bg-0);
        font-weight: 600;
        color: var(--cs-text-tertiary);
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }
      .cs-table .num {
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      .cs-table .actions {
        text-align: right;
        width: 100px;
      }
      .cs-table tbody tr:last-child td {
        border-bottom: none;
      }
      .cs-row.clickable {
        cursor: pointer;
      }
      .cs-row.clickable:hover {
        background: var(--cs-bg-2);
      }
      .cs-url {
        max-width: 360px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: var(--cs-text-primary);
      }
    `,
  ],
})
export class ImportListPageComponent implements OnInit {
  private readonly service = inject(VehicleImportService);
  private readonly router = inject(Router);

  protected readonly isLoading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly jobs = signal<ImportJobDto[]>([]);

  ngOnInit(): void {
    this.load();
  }

  protected startNew(): void {
    this.router.navigate(['/vehicle-imports', 'new']);
  }

  protected openJob(job: ImportJobDto): void {
    if (!this.isReviewable(job.status)) return;
    this.router.navigate(['/vehicle-imports', job.id, 'review']);
  }

  protected isReviewable(status: VehicleImportJobStatus): boolean {
    return (
      status === 'ReadyForReview' ||
      status === 'Extracting' ||
      status === 'PartiallyCommitted' ||
      status === 'Committed' ||
      status === 'AwaitingConfirmation'
    );
  }

  protected jobStatusLabel(status: VehicleImportJobStatus): string {
    return JOB_STATUS_LABELS[status];
  }

  protected jobBadgeVariant(status: VehicleImportJobStatus) {
    return jobStatusVariant(status);
  }

  private load(): void {
    this.isLoading.set(true);
    this.error.set(null);
    this.service.listJobs(1, 50).subscribe({
      next: (paged) => {
        this.jobs.set(paged.items);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Greška pri učitavanju importa.');
        this.isLoading.set(false);
      },
    });
  }
}
