import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { WizardStepperComponent, WizardStep } from '../../../shared/components/wizard-stepper/wizard-stepper.component';
import { StartImportDiscoveryResponse } from '../models/vehicle-import.model';
import { VehicleImportService } from '../services/vehicle-import.service';

type WizardState = 'idle' | 'analyzing' | 'awaiting-confirm' | 'starting' | 'done' | 'error';

@Component({
  selector: 'app-import-wizard-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, LucideAngularModule, WizardStepperComponent],
  template: `
    <div class="cs-page">
      <header class="cs-page-head">
        <div>
          <h1 class="cs-page-title">Novi import</h1>
          <p class="cs-page-sub">Uvezi vozila iz svoje postojeće web stranice u tri koraka</p>
        </div>
      </header>

      <div class="cs-stepper-wrap">
        <app-wizard-stepper [steps]="steps" [current]="current()" (jump)="jumpTo($event)" />
      </div>

      <div class="cs-pane">
        @switch (current()) {
          @case (0) {
            <div class="cs-step-card">
              <h2>URL kataloga vozila</h2>
              <p class="cs-help">
                Zalijepi link svoje stranice gdje su izlistana sva vozila (npr. <em>https://moja-rentakar.ba/automobili</em>).
                Podržavamo samo statičke HTML stranice u ovoj fazi.
              </p>

              <label class="cs-field">
                <span class="cs-field-label">Source URL</span>
                <input
                  type="url"
                  placeholder="https://…"
                  [ngModel]="sourceUrl()"
                  (ngModelChange)="sourceUrl.set($event)"
                  name="sourceUrl"
                  [disabled]="state() === 'analyzing'"
                />
              </label>

              @if (state() === 'error' && errorMessage()) {
                <div class="cs-error">{{ errorMessage() }}</div>
              }

              <div class="cs-actions">
                <button type="button" class="cs-btn-ghost" (click)="cancel()">Otkaži</button>
                <button
                  type="button"
                  class="cs-btn-primary"
                  [disabled]="!canAnalyze()"
                  (click)="analyze()"
                >
                  @if (state() === 'analyzing') {
                    Analiziram…
                  } @else {
                    <lucide-icon name="search" [size]="15" /> Analiziraj URL
                  }
                </button>
              </div>
            </div>
          }
          @case (1) {
            <div class="cs-step-card">
              <h2>Procjena troška</h2>
              <p class="cs-help">
                Pronašli smo {{ discovery()?.estimatedItemCount ?? 0 }} vozila na stranici tipa
                <strong>{{ discovery()?.pageType }}</strong>. Prije nego što pokrenemo ekstrakciju,
                provjeri procjenu troška kredita.
              </p>

              <div class="cs-summary">
                <div class="cs-stat">
                  <span class="cs-stat-label">Broj vozila</span>
                  <span class="cs-stat-value">{{ discovery()?.estimatedItemCount ?? 0 }}</span>
                </div>
                <div class="cs-stat">
                  <span class="cs-stat-label">Procjena troška</span>
                  <span class="cs-stat-value">
                    \${{ (discovery()?.estimatedCost ?? 0) | number: '1.2-2' }}
                  </span>
                </div>
                <div class="cs-stat">
                  <span class="cs-stat-label">Tip stranice</span>
                  <span class="cs-stat-value">{{ discovery()?.pageType }}</span>
                </div>
              </div>

              <p class="cs-note">
                <lucide-icon name="info" [size]="14" />
                Procjena je gornja granica. Stvarni trošak po vozilu se naplaćuje na osnovu utrošenih
                tokena, a neiskorišteni dio se vraća na kraju.
              </p>

              @if (state() === 'error' && errorMessage()) {
                <div class="cs-error">{{ errorMessage() }}</div>
              }

              <div class="cs-actions">
                <button type="button" class="cs-btn-ghost" (click)="back()" [disabled]="state() === 'starting'">
                  Nazad
                </button>
                <button
                  type="button"
                  class="cs-btn-primary"
                  [disabled]="state() === 'starting'"
                  (click)="confirmAndStart()"
                >
                  @if (state() === 'starting') {
                    Pokrećem…
                  } @else {
                    <lucide-icon name="play" [size]="15" /> Potvrdi i pokreni
                  }
                </button>
              </div>
            </div>
          }
          @case (2) {
            <div class="cs-step-card cs-step-success">
              <lucide-icon name="check-circle" [size]="48" class="cs-success-icon" />
              <h2>Import je pokrenut</h2>
              <p class="cs-help">
                Sad ekstrahujemo podatke svake stranice u pozadini. Ovo može potrajati nekoliko minuta
                u zavisnosti od broja vozila. Preusmjeravamo te na stranicu pregleda gdje možeš
                pratiti napredak.
              </p>
              <div class="cs-actions">
                <button type="button" class="cs-btn-primary" (click)="goToReview()">
                  <lucide-icon name="arrow-right" [size]="15" /> Pregled importa
                </button>
              </div>
            </div>
          }
        }
      </div>
    </div>
  `,
  styles: [
    `
      .cs-page {
        padding: 28px;
        max-width: 920px;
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
      .cs-stepper-wrap {
        padding: 16px 0;
      }
      .cs-pane {
        display: flex;
        justify-content: center;
      }
      .cs-step-card {
        background: var(--cs-bg-1);
        border: 1px solid var(--cs-border);
        border-radius: 14px;
        padding: 28px;
        width: 100%;
        max-width: 720px;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .cs-step-card h2 {
        font-family: var(--font-display);
        font-size: 18px;
        font-weight: 700;
        color: var(--cs-text-primary);
        margin: 0;
      }
      .cs-help {
        font-size: 13px;
        color: var(--cs-text-tertiary);
        margin: 0;
        line-height: 1.55;
      }
      .cs-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .cs-field-label {
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--cs-text-quaternary);
      }
      .cs-field input {
        background: var(--cs-bg-2);
        border: 1px solid var(--cs-border);
        border-radius: 9px;
        padding: 10px 12px;
        font-family: var(--font-text);
        font-size: 14px;
        color: var(--cs-text-primary);
        outline: none;
      }
      .cs-field input:focus {
        border-color: var(--cs-accent);
        box-shadow: 0 0 0 3px rgba(216, 255, 60, 0.18);
      }
      .cs-summary {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 12px;
        background: var(--cs-bg-0);
        border: 1px solid var(--cs-border-subtle);
        border-radius: 12px;
        padding: 16px;
      }
      .cs-stat {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .cs-stat-label {
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--cs-text-quaternary);
      }
      .cs-stat-value {
        font-family: var(--font-display);
        font-size: 22px;
        font-weight: 700;
        color: var(--cs-text-primary);
      }
      .cs-note {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        font-size: 12px;
        color: var(--cs-text-tertiary);
        background: var(--cs-bg-0);
        padding: 10px 12px;
        border-radius: 8px;
        border: 1px solid var(--cs-border-subtle);
        margin: 0;
      }
      .cs-error {
        background: var(--cs-status-danger-soft);
        color: var(--cs-status-danger);
        padding: 10px 12px;
        border-radius: 8px;
        font-size: 13px;
      }
      .cs-actions {
        display: flex;
        justify-content: flex-end;
        gap: 10px;
        margin-top: 4px;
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
        padding: 9px 16px;
        color: var(--cs-text-primary);
        font-family: var(--font-text);
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      .cs-btn-ghost:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .cs-step-success {
        align-items: center;
        text-align: center;
      }
      .cs-success-icon {
        color: var(--cs-status-active);
      }
    `,
  ],
})
export class ImportWizardPageComponent {
  private readonly service = inject(VehicleImportService);
  private readonly router = inject(Router);

  readonly steps: WizardStep[] = [
    { label: 'Izvor', icon: 'link' },
    { label: 'Procjena', icon: 'calculator' },
    { label: 'Pokrenuto', icon: 'check-circle' },
  ];

  readonly current = signal(0);
  readonly state = signal<WizardState>('idle');
  readonly errorMessage = signal<string | null>(null);
  readonly discovery = signal<StartImportDiscoveryResponse | null>(null);

  readonly sourceUrl = signal('');

  readonly canAnalyze = computed(() => {
    if (this.state() === 'analyzing') return false;
    const url = this.sourceUrl().trim();
    return /^https?:\/\/.+/i.test(url);
  });

  jumpTo(i: number): void {
    if (i < this.current()) this.current.set(i);
  }

  back(): void {
    if (this.current() > 0 && this.state() !== 'starting') {
      this.current.update((c) => c - 1);
      this.state.set('idle');
      this.errorMessage.set(null);
    }
  }

  cancel(): void {
    this.router.navigate(['/vehicle-imports']);
  }

  analyze(): void {
    if (!this.canAnalyze()) return;
    this.state.set('analyzing');
    this.errorMessage.set(null);

    this.service.startDiscovery({ sourceUrl: this.sourceUrl().trim() }).subscribe({
      next: (res) => {
        this.discovery.set(res);
        this.state.set('awaiting-confirm');
        this.current.set(1);
      },
      error: (err) => {
        this.state.set('error');
        this.errorMessage.set(this.formatError(err));
      },
    });
  }

  confirmAndStart(): void {
    const job = this.discovery();
    if (!job) return;

    this.state.set('starting');
    this.errorMessage.set(null);

    this.service.confirmExtraction(job.jobId).subscribe({
      next: () => {
        this.state.set('done');
        this.current.set(2);
      },
      error: (err) => {
        this.state.set('error');
        this.errorMessage.set(this.formatError(err));
      },
    });
  }

  goToReview(): void {
    const job = this.discovery();
    if (!job) return;
    this.router.navigate(['/vehicle-imports', job.jobId, 'review']);
  }

  private formatError(err: unknown): string {
    const e = err as { error?: { message?: string; code?: string } };
    return e?.error?.message ?? 'Greška. Pokušaj ponovo ili kontaktiraj podršku.';
  }
}
