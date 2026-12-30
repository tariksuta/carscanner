import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval, switchMap } from 'rxjs';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import {
  ImportItemDto,
  ImportJobDto,
  ITEM_STATUS_LABELS,
  JOB_STATUS_LABELS,
  VehicleExtractDto,
  VehicleImportItemStatus,
  VehicleImportJobStatus,
  itemStatusVariant,
  jobStatusVariant,
} from '../models/vehicle-import.model';
import { VehicleImportService } from '../services/vehicle-import.service';
import { ImportItemEditModalComponent } from '../components/import-item-edit-modal.component';

interface ParsedItem extends ImportItemDto {
  parsed: VehicleExtractDto | null;
}

@Component({
  selector: 'app-import-review-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    LucideAngularModule,
    StatusBadgeComponent,
    DatePipe,
    ImportItemEditModalComponent,
  ],
  template: `
    <div class="cs-page">
      <header class="cs-page-head">
        <div>
          <h1 class="cs-page-title">Pregled importa</h1>
          @if (job(); as j) {
            <p class="cs-page-sub" [title]="j.sourceUrl">
              {{ j.sourceUrl }} · {{ j.createdAtUtc | date: 'dd.MM.yyyy HH:mm' }}
            </p>
          }
        </div>
        <div class="cs-head-actions">
          <button type="button" class="cs-btn-ghost" (click)="goBack()">
            <lucide-icon name="arrow-left" [size]="15" /> Nazad na importe
          </button>
        </div>
      </header>

      @if (isLoading()) {
        <div class="cs-loading">Učitavanje…</div>
      } @else if (error()) {
        <div class="cs-error">{{ error() }}</div>
      } @else if (job(); as j) {
        <div class="cs-summary">
          <div class="cs-summary-status">
            <app-status-badge [label]="jobStatusLabel(j.status)" [variant]="jobBadgeVariant(j.status)" />
          </div>
          <div class="cs-stat">
            <span class="cs-stat-label">Ukupno</span>
            <span class="cs-stat-value">{{ j.totalItems }}</span>
          </div>
          <div class="cs-stat">
            <span class="cs-stat-label">Izvučeno</span>
            <span class="cs-stat-value">{{ j.extractedItems }}</span>
          </div>
          <div class="cs-stat">
            <span class="cs-stat-label">Importovano</span>
            <span class="cs-stat-value">{{ j.committedItems }}</span>
          </div>
          <div class="cs-stat">
            <span class="cs-stat-label">Neuspjelo</span>
            <span class="cs-stat-value">{{ j.failedItems }}</span>
          </div>
          @if (isPolling()) {
            <div class="cs-polling">
              <lucide-icon name="loader-2" [size]="14" class="cs-spin" />
              Ekstrakcija u toku…
            </div>
          }
        </div>

        @if (j.failureReason) {
          <div class="cs-error">{{ j.failureReason }}</div>
        }

        <div class="cs-toolbar">
          <label class="cs-checkbox cs-all">
            <input
              type="checkbox"
              [checked]="allReviewableSelected()"
              [disabled]="!canCommit()"
              (change)="toggleAll($event)"
            />
            <span>Odaberi sva ({{ reviewableCount() }})</span>
          </label>

          <div class="cs-toolbar-right">
            @if (canCancelJob()) {
              <button type="button" class="cs-btn-ghost danger" (click)="cancelJob()">
                <lucide-icon name="x" [size]="14" /> Otkaži import
              </button>
            }
            @if (j.status === 'ReadyForReview' || j.status === 'PartiallyCommitted') {
              <button
                type="button"
                class="cs-btn-primary"
                [disabled]="selectedIds().size === 0 || isCommitting()"
                (click)="commitSelected()"
              >
                @if (isCommitting()) {
                  Importujem…
                } @else {
                  <lucide-icon name="check" [size]="15" />
                  Importuj odabrana ({{ selectedIds().size }})
                }
              </button>
            }
          </div>
        </div>

        @if (items().length === 0) {
          <div class="cs-empty">Nema vozila za prikaz.</div>
        } @else {
          <div class="cs-table-wrap">
            <table class="cs-table">
              <thead>
                <tr>
                  <th class="checkbox-col"></th>
                  <th>Marka / Model</th>
                  <th>God.</th>
                  <th>Tablice</th>
                  <th>VIN</th>
                  <th>Status</th>
                  <th class="actions">Akcije</th>
                </tr>
              </thead>
              <tbody>
                @for (item of items(); track item.id) {
                  <tr [class.cs-row-disabled]="!isReviewable(item.status)">
                    <td class="checkbox-col">
                      <input
                        type="checkbox"
                        [checked]="selectedIds().has(item.id)"
                        [disabled]="!isReviewable(item.status)"
                        (change)="toggleOne(item.id, $event)"
                      />
                    </td>
                    <td>
                      <div class="cs-cell-main">
                        {{ item.parsed?.brand ?? '—' }} {{ item.parsed?.model ?? '' }}
                      </div>
                      <div class="cs-cell-sub" [title]="item.sourceUrl">{{ item.sourceUrl }}</div>
                    </td>
                    <td>{{ item.parsed?.year ?? '—' }}</td>
                    <td>{{ item.parsed?.licensePlate ?? '—' }}</td>
                    <td class="mono">{{ item.parsed?.vin ?? '—' }}</td>
                    <td>
                      <app-status-badge
                        [label]="itemStatusLabel(item.status)"
                        [variant]="itemBadgeVariant(item.status)"
                      />
                      @if (item.failureReason) {
                        <div class="cs-fail-reason" [title]="item.failureReason">
                          {{ item.failureReason }}
                        </div>
                      }
                    </td>
                    <td class="actions">
                      @if (isReviewable(item.status)) {
                        <button type="button" class="cs-btn-mini" (click)="openEdit(item)">
                          Uredi
                        </button>
                        <button type="button" class="cs-btn-mini danger" (click)="reject(item)">
                          Odbaci
                        </button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }

      @if (editing(); as e) {
        <app-import-item-edit-modal
          [isOpen]="!!e"
          [item]="e"
          (save)="onItemSaved($event)"
          (close)="closeEdit()"
        />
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
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 720px;
        white-space: nowrap;
      }
      .cs-head-actions {
        display: flex;
        gap: 10px;
      }
      .cs-summary {
        display: flex;
        align-items: center;
        gap: 24px;
        background: var(--cs-bg-1);
        border: 1px solid var(--cs-border);
        border-radius: 12px;
        padding: 16px 20px;
      }
      .cs-summary-status {
        margin-right: 12px;
      }
      .cs-stat {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .cs-stat-label {
        font-size: 10px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--cs-text-quaternary);
      }
      .cs-stat-value {
        font-family: var(--font-display);
        font-size: 18px;
        font-weight: 700;
        color: var(--cs-text-primary);
      }
      .cs-polling {
        margin-left: auto;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        color: var(--cs-text-tertiary);
        font-size: 12px;
      }
      @keyframes cs-spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      .cs-spin {
        animation: cs-spin 1s linear infinite;
      }
      .cs-toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: var(--cs-bg-1);
        border: 1px solid var(--cs-border);
        border-radius: 10px;
        padding: 10px 14px;
      }
      .cs-checkbox {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-size: 13px;
        color: var(--cs-text-primary);
        cursor: pointer;
      }
      .cs-toolbar-right {
        display: flex;
        gap: 8px;
      }
      .cs-btn-primary {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 9px 16px;
        border-radius: 9px;
        background: var(--cs-accent);
        border: none;
        color: var(--cs-accent-ink);
        font-family: var(--font-text);
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      .cs-btn-primary:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .cs-btn-ghost {
        background: transparent;
        border: 1px solid var(--cs-border);
        border-radius: 9px;
        padding: 9px 14px;
        color: var(--cs-text-primary);
        font-family: var(--font-text);
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .cs-btn-ghost.danger {
        color: var(--cs-status-danger);
        border-color: var(--cs-status-danger-soft);
      }
      .cs-btn-mini {
        background: transparent;
        border: 1px solid var(--cs-border);
        border-radius: 7px;
        padding: 4px 9px;
        font-size: 11px;
        font-weight: 600;
        color: var(--cs-text-primary);
        cursor: pointer;
        margin-right: 4px;
      }
      .cs-btn-mini.danger {
        color: var(--cs-status-danger);
        border-color: var(--cs-status-danger-soft);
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
        padding: 11px 14px;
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
      .cs-table .checkbox-col {
        width: 38px;
      }
      .cs-table .actions {
        width: 160px;
        text-align: right;
      }
      .cs-table .mono {
        font-family: var(--font-mono);
        font-size: 12px;
      }
      .cs-cell-main {
        font-weight: 600;
        color: var(--cs-text-primary);
      }
      .cs-cell-sub {
        font-size: 11px;
        color: var(--cs-text-quaternary);
        max-width: 320px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .cs-row-disabled {
        opacity: 0.55;
      }
      .cs-fail-reason {
        font-size: 11px;
        color: var(--cs-status-danger);
        max-width: 240px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        margin-top: 2px;
      }
      .cs-loading,
      .cs-empty {
        padding: 48px;
        text-align: center;
        color: var(--cs-text-tertiary);
      }
      .cs-error {
        background: var(--cs-status-danger-soft);
        color: var(--cs-status-danger);
        padding: 10px 14px;
        border-radius: 8px;
        font-size: 13px;
      }
    `,
  ],
})
export class ImportReviewPageComponent implements OnInit, OnDestroy {
  private readonly service = inject(VehicleImportService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isLoading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly job = signal<ImportJobDto | null>(null);
  protected readonly items = signal<ParsedItem[]>([]);
  protected readonly selectedIds = signal<Set<string>>(new Set());
  protected readonly isCommitting = signal(false);
  protected readonly editing = signal<ParsedItem | null>(null);

  private jobId = '';

  protected readonly isPolling = computed(() => this.job()?.status === 'Extracting');

  protected readonly reviewableCount = computed(
    () => this.items().filter((i) => this.isReviewable(i.status)).length,
  );

  protected readonly allReviewableSelected = computed(() => {
    const selected = this.selectedIds();
    const reviewable = this.items().filter((i) => this.isReviewable(i.status));
    return reviewable.length > 0 && reviewable.every((i) => selected.has(i.id));
  });

  protected readonly canCommit = computed(() => {
    const s = this.job()?.status;
    return s === 'ReadyForReview' || s === 'PartiallyCommitted';
  });

  protected readonly canCancelJob = computed(() => {
    const s = this.job()?.status;
    return s === 'AwaitingConfirmation' || s === 'Extracting' || s === 'ReadyForReview';
  });

  ngOnInit(): void {
    this.jobId = this.route.snapshot.paramMap.get('jobId') ?? '';
    if (!this.jobId) {
      this.error.set('Job ID nedostaje.');
      this.isLoading.set(false);
      return;
    }
    this.loadAll();
    interval(5000)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        switchMap(() => {
          return this.service.getJob(this.jobId);
        }),
      )
      .subscribe({
        next: (j) => {
          const prevStatus = this.job()?.status;
          this.job.set(j);
          if (prevStatus !== j.status || j.status === 'Extracting') {
            this.reloadItems();
          }
        },
        error: () => {},
      });
  }

  ngOnDestroy(): void {}

  protected goBack(): void {
    this.router.navigate(['/vehicle-imports']);
  }

  protected jobStatusLabel(s: VehicleImportJobStatus): string {
    return JOB_STATUS_LABELS[s];
  }

  protected itemStatusLabel(s: VehicleImportItemStatus): string {
    return ITEM_STATUS_LABELS[s];
  }

  protected jobBadgeVariant(s: VehicleImportJobStatus) {
    return jobStatusVariant(s);
  }

  protected itemBadgeVariant(s: VehicleImportItemStatus) {
    return itemStatusVariant(s);
  }

  protected isReviewable(s: VehicleImportItemStatus): boolean {
    return s === 'Extracted' || s === 'Edited';
  }

  protected toggleAll(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const next = new Set(this.selectedIds());
    if (checked) {
      this.items().forEach((i) => {
        if (this.isReviewable(i.status)) next.add(i.id);
      });
    } else {
      this.items().forEach((i) => next.delete(i.id));
    }
    this.selectedIds.set(next);
  }

  protected toggleOne(id: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const next = new Set(this.selectedIds());
    if (checked) next.add(id);
    else next.delete(id);
    this.selectedIds.set(next);
  }

  protected openEdit(item: ParsedItem): void {
    this.editing.set(item);
  }

  protected closeEdit(): void {
    this.editing.set(null);
  }

  protected onItemSaved(payload: VehicleExtractDto): void {
    const item = this.editing();
    if (!item) return;

    this.service.updateItem(this.jobId, item.id, payload).subscribe({
      next: () => {
        this.editing.set(null);
        this.reloadItems();
      },
      error: (err) => this.error.set(this.formatError(err)),
    });
  }

  protected reject(item: ParsedItem): void {
    this.service.rejectItem(this.jobId, item.id).subscribe({
      next: () => {
        const next = new Set(this.selectedIds());
        next.delete(item.id);
        this.selectedIds.set(next);
        this.reloadItems();
      },
      error: (err) => this.error.set(this.formatError(err)),
    });
  }

  protected cancelJob(): void {
    if (!confirm('Otkazati ovaj import? Ova akcija je nepovratna.')) return;
    this.service.cancel(this.jobId).subscribe({
      next: () => this.router.navigate(['/vehicle-imports']),
      error: (err) => this.error.set(this.formatError(err)),
    });
  }

  protected commitSelected(): void {
    const ids = Array.from(this.selectedIds());
    if (ids.length === 0) return;

    this.isCommitting.set(true);
    this.service.commit(this.jobId, { selectedItemIds: ids }).subscribe({
      next: (res) => {
        this.isCommitting.set(false);
        this.selectedIds.set(new Set());
        this.loadAll();
        alert(
          `Importovano ${res.committedCount}, neuspjelo ${res.failedCount}, odbačeno ${res.rejectedCount}.`,
        );
      },
      error: (err) => {
        this.isCommitting.set(false);
        this.error.set(this.formatError(err));
      },
    });
  }

  private loadAll(): void {
    this.isLoading.set(true);
    this.service.getJob(this.jobId).subscribe({
      next: (j) => {
        this.job.set(j);
        this.reloadItems();
      },
      error: (err) => {
        this.error.set(this.formatError(err));
        this.isLoading.set(false);
      },
    });
  }

  private reloadItems(): void {
    this.service.listItems(this.jobId).subscribe({
      next: (raw) => {
        const parsed: ParsedItem[] = raw.map((i) => ({ ...i, parsed: this.tryParseJson(i.effectiveJson) }));
        this.items.set(parsed);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.error.set(this.formatError(err));
        this.isLoading.set(false);
      },
    });
  }

  private tryParseJson(json: string | null): VehicleExtractDto | null {
    if (!json) return null;
    try {
      const raw = JSON.parse(json);
      return this.normalizeKeys(raw) as VehicleExtractDto;
    } catch {
      return null;
    }
  }

  private normalizeKeys(input: unknown): unknown {
    if (input === null || input === undefined) return input;
    if (Array.isArray(input)) return input.map((v) => this.normalizeKeys(v));
    if (typeof input !== 'object') return input;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      const nk = k.charAt(0).toLowerCase() + k.slice(1);
      out[nk] = this.normalizeKeys(v);
    }
    return out;
  }

  private formatError(err: unknown): string {
    const e = err as { error?: { message?: string } };
    return e?.error?.message ?? 'Greška. Pokušaj ponovo.';
  }
}
