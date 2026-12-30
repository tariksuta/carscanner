import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import {
  IonContent,
  IonIcon,
  IonSpinner,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  chevronBackOutline,
  openOutline,
  sparklesOutline,
  carOutline,
  shieldOutline,
  playOutline,
  arrowUpOutline,
} from 'ionicons/icons';
import { DamageReportService } from '../../services/damage-report.service';
import {
  DamageItem,
  DamageReport,
  DamageReportStatus,
  DamageSeverity,
} from '../../models/damage-report.model';
import { CarTopDownComponent, DamagePin } from '../../../../shared/ui/car-top-down.component';
import { StatusBadgeComponent } from '../../../../shared/ui/status-badge.component';
import { damageStatusTone, severityColor } from '../../../../shared/utils/status-tones';

const PIN_POSITIONS: Record<number, { x: number; y: number }> = {
  0: { x: 80,  y: 40  }, // Front
  1: { x: 80,  y: 260 }, // Back
  2: { x: 38,  y: 150 }, // Left
  3: { x: 122, y: 150 }, // Right
};

@Component({
  selector: 'app-damage-report-detail',
  imports: [
    DatePipe,
    IonContent,
    IonIcon,
    IonSpinner,
    CarTopDownComponent,
    StatusBadgeComponent,
  ],
  template: `
    <ion-content [fullscreen]="true" class="dr-content">
      @if (isLoading() && !report()) {
        <div class="loading">
          <ion-spinner name="crescent"></ion-spinner>
        </div>
      } @else if (report(); as r) {
        <div class="scroll">
          <header class="top-bar">
            <button type="button" class="icon-btn" (click)="back()" aria-label="Nazad">
              <ion-icon name="chevron-back-outline" aria-hidden="true"></ion-icon>
            </button>
            <div class="top-title">Damage Report</div>
            <button type="button" class="icon-btn" aria-label="Podijeli">
              <ion-icon name="open-outline" aria-hidden="true"></ion-icon>
            </button>
          </header>

          <!-- AI banner (always shown — adapts by status) -->
          <section class="banner-wrap">
            <div class="banner" [attr.data-variant]="bannerVariant()">
              <div class="banner-body">
                <div class="banner-eyebrow">
                  <ion-icon name="sparkles-outline" aria-hidden="true"></ion-icon>
                  <span>AI analiza</span>
                  <span class="banner-when">&middot; {{ r.requestedAt | date:'dd.MM. HH:mm' }}</span>
                </div>
                <div class="banner-title">{{ bannerTitle(r) }}</div>
                <div class="banner-sub">{{ bannerSub(r) }}</div>
              </div>
              @if (totalCost() !== null) {
                <div class="banner-cost">
                  <div class="cost-label">Procjena</div>
                  <div class="cost-value mono">
                    {{ totalCost() }}<span class="cost-unit">KM</span>
                  </div>
                </div>
              }
            </div>
          </section>

          <!-- Vehicle meta row -->
          <section class="meta-row">
            <span class="meta-icon"><ion-icon name="car-outline"></ion-icon></span>
            <div class="meta-main">
              <div class="meta-title">Rental #{{ r.rentalId.slice(0, 8) }}</div>
              <div class="meta-sub">
                <span class="mono">#{{ r.id.slice(0, 8) }}</span>
              </div>
            </div>
            <app-status-badge [tone]="toneFor(r.status)" size="sm">
              {{ statusLabelBs(r.status) }}
            </app-status-badge>
          </section>

          <!-- Damage diagram + legend -->
          @if (pins().length > 0) {
            <section class="diagram-wrap">
              <div class="diagram-card">
                <div class="diagram">
                  <app-car-top-down
                    [size]="130"
                    stroke="var(--text-tertiary)"
                    [strokeWidth]="1.2"
                    [pins]="pins()"
                    (pinClick)="activatePin($event.id)"
                  />
                </div>
                <div class="legend">
                  <div class="legend-head">Mapa oštećenja</div>
                  @for (item of r.damageItems; track item.id; let ix = $index) {
                    <button
                      type="button"
                      class="legend-row"
                      [class.active]="activePinId() === item.id"
                      (click)="activatePin(item.id)"
                    >
                      <span class="legend-num" [style.background]="sevColor(item.severity)">
                        {{ ix + 1 }}
                      </span>
                      <span class="legend-main">
                        <span class="legend-area">{{ item.description }}</span>
                        @if (item.estimatedCost) {
                          <span class="mono legend-cost">{{ item.estimatedCost }} KM</span>
                        }
                      </span>
                    </button>
                  }
                </div>
              </div>
            </section>
          }

          @if (hasPhotoPair()) {
            <section class="compare-head">
              <div class="compare-title">Poređenje: Pickup &harr; Povrat</div>
              <div class="compare-hint">Povuci za pregled</div>
            </section>

            <section class="compare-wrap">
              @let pair = firstPair();
              @if (pair) {
                <div class="compare">
                  <div class="compare-pickup" [style.background-image]="pair.pickup ? 'url(' + pair.pickup + ')' : null">
                    <span class="compare-tag tag-pickup">PICKUP</span>
                  </div>
                  <div
                    class="compare-return"
                    [style.clip-path]="'inset(0 0 0 ' + sliderPos() + '%)'"
                    [style.background-image]="pair.return ? 'url(' + pair.return + ')' : null"
                  >
                    <span class="compare-tag tag-return">POVRAT</span>
                  </div>
                  <div class="slider-handle" [style.left]="sliderPos() + '%'">
                    <span class="handle-grip">
                      <span class="handle-arrow left"></span>
                      <span class="handle-arrow right"></span>
                    </span>
                  </div>
                  <input
                    type="range" min="0" max="100" step="1"
                    [value]="sliderPos()"
                    (input)="onSlide($event)"
                    aria-label="Pickup vs povrat"
                    class="slider-input"
                  />
                </div>
              }
            </section>
          }

          <!-- Damage items list -->
          @if (r.damageItems.length > 0) {
            <section class="items-head">Stavke oštećenja</section>
            <section class="items">
              @for (item of r.damageItems; track item.id; let ix = $index) {
                <div
                  class="item-card"
                  [class.active]="activePinId() === item.id"
                >
                  <div class="item-body">
                    <span class="item-num" [style.background]="sevColor(item.severity)">
                      {{ ix + 1 }}
                    </span>
                    <div class="item-main">
                      <div class="item-head">
                        <span class="item-title">{{ item.description }}</span>
                        @if (item.estimatedCost) {
                          <span class="mono item-cost">{{ item.estimatedCost }} KM</span>
                        }
                      </div>
                      <div class="item-badges">
                        <app-status-badge [tone]="sevTone(item.severity)" size="sm">
                          {{ severityLabelBs(item.severity) }}
                        </app-status-badge>
                        <div class="thumb-pair">
                          <span class="thumb thumb-pickup">PICKUP</span>
                          <span
                            class="thumb thumb-return"
                            [style.border-color]="sevColor(item.severity)"
                            [style.color]="sevColor(item.severity)"
                          >POVRAT</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              }
            </section>
          }

          @if (r.status === DamageReportStatus.Pending || r.status === DamageReportStatus.Failed) {
            <section class="cta-section">
              <button
                type="button"
                class="btn btn-primary"
                [disabled]="isAnalyzing()"
                (click)="triggerAnalysis(r.id)"
              >
                @if (isAnalyzing()) {
                  <ion-spinner name="crescent"></ion-spinner>
                } @else {
                  <ion-icon name="play-outline" aria-hidden="true"></ion-icon>
                  Pokreni AI analizu
                }
              </button>
            </section>
          }

          @if (r.errorMessage) {
            <section class="error-section">
              <div class="error-card">{{ r.errorMessage }}</div>
            </section>
          }

          <div class="bottom-spacer"></div>
        </div>

        @if (r.status === DamageReportStatus.DamageDetected || r.status === DamageReportStatus.Completed) {
          <div class="fixed-cta">
            <button type="button" class="btn btn-ghost">
              <ion-icon name="arrow-up-outline" aria-hidden="true"></ion-icon>
              Pošalji klijentu
            </button>
            <button type="button" class="btn btn-primary">
              <ion-icon name="shield-outline" aria-hidden="true"></ion-icon>
              Potvrdi izvještaj
            </button>
          </div>
        }
      }
    </ion-content>
  `,
  styles: [`
    ion-content.dr-content { --background: var(--bg-0); }

    .loading {
      height: 100%;
      display: flex; align-items: center; justify-content: center;
    }

    .scroll { padding-top: 8px; padding-bottom: 120px; }

    .top-bar {
      padding: 8px 16px 4px;
      display: flex; align-items: center; justify-content: space-between;
    }
    .icon-btn {
      width: 40px; height: 40px; border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--bg-2);
      color: var(--text-primary);
      display: flex; align-items: center; justify-content: center;
      cursor: pointer;
    }
    .icon-btn ion-icon { font-size: 18px; }
    .top-title { font-size: 13px; font-weight: 600; color: var(--text-primary); }

    .banner-wrap { padding: 12px 16px 8px; }
    .banner {
      border-radius: var(--r-lg);
      padding: 16px;
      display: flex; align-items: flex-start; gap: 12px;
    }
    .banner[data-variant="danger"] {
      background: linear-gradient(135deg, rgba(255, 92, 92, 0.12), rgba(255, 154, 60, 0.08));
      border: 1px solid rgba(255, 92, 92, 0.25);
    }
    .banner[data-variant="active"] {
      background: linear-gradient(135deg, rgba(59, 212, 160, 0.12), rgba(91, 159, 255, 0.08));
      border: 1px solid rgba(59, 212, 160, 0.25);
    }
    .banner[data-variant="pending"] {
      background: var(--bg-2);
      border: 1px solid var(--border);
    }
    .banner-body { flex: 1; min-width: 0; }
    .banner-eyebrow {
      display: flex; align-items: center; gap: 6px;
      font-size: 10px; font-weight: 700;
      letter-spacing: 0.12em; text-transform: uppercase;
      color: var(--status-danger);
      margin-bottom: 8px;
    }
    .banner[data-variant="active"] .banner-eyebrow { color: var(--status-active); }
    .banner[data-variant="pending"] .banner-eyebrow { color: var(--text-secondary); }
    .banner-eyebrow ion-icon { font-size: 14px; }
    .banner-when { color: var(--text-tertiary); letter-spacing: 0; font-weight: 400; text-transform: none; }
    .banner-title {
      font-family: var(--font-display);
      font-size: 20px; font-weight: 700;
      letter-spacing: -0.02em;
      line-height: 1.2;
      color: var(--text-primary);
    }
    .banner-sub {
      font-size: 13px; color: var(--text-secondary);
      margin-top: 4px;
    }
    .banner-cost { text-align: right; }
    .cost-label {
      font-size: 10px; color: var(--text-tertiary);
      font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase;
    }
    .cost-value {
      font-family: var(--font-display);
      font-size: 22px; font-weight: 700;
      color: var(--status-danger);
    }
    .banner[data-variant="active"] .cost-value { color: var(--status-active); }
    .cost-unit { font-size: 12px; margin-left: 2px; }

    .meta-row {
      padding: 0 16px 12px;
      display: flex; align-items: center; gap: 12px;
    }
    .meta-icon {
      width: 40px; height: 40px; border-radius: 10px;
      background: var(--bg-3);
      color: var(--text-secondary);
      display: flex; align-items: center; justify-content: center;
    }
    .meta-icon ion-icon { font-size: 20px; }
    .meta-main { flex: 1; min-width: 0; }
    .meta-title { font-size: 14px; font-weight: 600; color: var(--text-primary); }
    .meta-sub { font-size: 11px; color: var(--text-tertiary); }

    .diagram-wrap { padding: 0 16px 16px; }
    .diagram-card {
      background: var(--bg-2);
      border-radius: var(--r-lg);
      padding: 16px 12px;
      border: 1px solid var(--border-subtle);
      display: flex; gap: 16px;
    }
    .diagram {
      flex-shrink: 0; width: 140px;
      display: flex; align-items: center; justify-content: center;
    }
    .legend { flex: 1; display: flex; flex-direction: column; gap: 8px; }
    .legend-head {
      font-size: 11px; font-weight: 700;
      color: var(--text-tertiary);
      letter-spacing: 0.08em; text-transform: uppercase;
    }
    .legend-row {
      display: flex; align-items: center; gap: 8px;
      padding: 6px 8px;
      border-radius: 8px;
      background: transparent;
      border: none;
      cursor: pointer;
      text-align: left;
      color: inherit;
      font-family: inherit;
    }
    .legend-row.active { background: var(--bg-3); }
    .legend-num {
      width: 20px; height: 20px;
      border-radius: 999px;
      color: #0A0B0D;
      font-size: 10px; font-weight: 700;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .legend-main {
      flex: 1; min-width: 0;
      display: flex; flex-direction: column; gap: 2px;
    }
    .legend-area {
      font-size: 12px; font-weight: 600;
      color: var(--text-primary);
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .legend-cost { font-size: 10px; color: var(--text-tertiary); }

    .compare-head {
      padding: 0 16px 8px;
      display: flex; align-items: center; justify-content: space-between;
    }
    .compare-title { font-size: 13px; font-weight: 600; color: var(--text-primary); }
    .compare-hint { font-size: 11px; color: var(--text-tertiary); }
    .compare-wrap { padding: 0 16px 16px; }
    .compare {
      position: relative;
      aspect-ratio: 4 / 3;
      border-radius: var(--r-lg);
      overflow: hidden;
      background: var(--bg-2);
      border: 1px solid var(--border-subtle);
    }
    .compare-pickup, .compare-return {
      position: absolute; inset: 0;
      background-size: cover; background-position: center;
    }
    .compare-pickup { background-color: #1e2a38; }
    .compare-return { background-color: #2a1e1e; }
    .compare-tag {
      position: absolute;
      top: 10px;
      padding: 4px 10px;
      background: rgba(0, 0, 0, 0.6);
      backdrop-filter: blur(6px);
      border-radius: 999px;
      font-size: 10px; font-weight: 700;
      letter-spacing: 0.08em;
      color: #fff;
    }
    .tag-pickup { left: 12px; }
    .tag-return { right: 12px; background: rgba(255, 92, 92, 0.3); }

    .slider-handle {
      position: absolute; top: 0; bottom: 0;
      width: 2px;
      background: #fff;
      transform: translateX(-50%);
      box-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
      pointer-events: none;
    }
    .handle-grip {
      position: absolute;
      top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      width: 36px; height: 36px; border-radius: 999px;
      background: #fff;
      display: flex; align-items: center; justify-content: center;
      gap: 2px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
    }
    .handle-arrow { width: 0; height: 0; border-top: 5px solid transparent; border-bottom: 5px solid transparent; }
    .handle-arrow.left { border-right: 6px solid #000; }
    .handle-arrow.right { border-left: 6px solid #000; }
    .slider-input {
      position: absolute; inset: 0;
      width: 100%; height: 100%;
      opacity: 0; cursor: ew-resize;
      -webkit-appearance: none;
      background: transparent;
    }

    .items-head {
      padding: 8px 16px 4px;
      font-size: 13px; font-weight: 600;
      color: var(--text-primary);
    }
    .items {
      padding: 0 16px;
      display: flex; flex-direction: column; gap: 10px;
    }
    .item-card {
      background: var(--bg-2);
      border-radius: var(--r-lg);
      padding: 14px;
      border: 1px solid var(--border-subtle);
    }
    .item-card.active {
      border-color: var(--accent);
      box-shadow: 0 0 0 4px rgba(216, 255, 60, 0.08);
    }
    .item-body { display: flex; align-items: flex-start; gap: 10px; }
    .item-num {
      width: 28px; height: 28px;
      border-radius: 999px;
      color: #0A0B0D;
      font-size: 12px; font-weight: 700;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .item-main { flex: 1; min-width: 0; }
    .item-head {
      display: flex; align-items: center; justify-content: space-between;
      gap: 8px;
    }
    .item-title {
      font-size: 14px; font-weight: 600;
      color: var(--text-primary);
    }
    .item-cost { font-size: 13px; font-weight: 700; color: var(--text-primary); }
    .item-badges {
      display: flex; align-items: center; gap: 8px;
      margin-top: 10px;
    }
    .thumb-pair { display: flex; gap: 6px; margin-left: auto; }
    .thumb {
      width: 44px; height: 34px;
      border-radius: 6px;
      border: 1px solid var(--border);
      display: flex; align-items: center; justify-content: center;
      font-size: 8px; font-weight: 700;
    }
    .thumb-pickup {
      background: linear-gradient(135deg, #1e2a38, #0f1620);
      color: var(--text-tertiary);
    }
    .thumb-return {
      background: linear-gradient(135deg, #2a1e1e, #1a0f10);
    }

    .cta-section { padding: 16px; }
    .btn {
      min-height: 54px;
      border-radius: var(--r-pill);
      border: none;
      font-family: var(--font-text);
      font-size: 14px; font-weight: 700;
      letter-spacing: -0.01em;
      display: flex; align-items: center; justify-content: center;
      gap: 8px;
      cursor: pointer;
      padding: 0 16px;
    }
    .btn ion-icon { font-size: 18px; --ionicon-stroke-width: 44px; }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-primary {
      background: var(--accent);
      color: var(--accent-ink);
      width: 100%;
    }
    .btn-ghost {
      background: var(--bg-2);
      color: var(--text-primary);
      border: 1px solid var(--border);
      font-weight: 600;
    }

    .error-section { padding: 0 16px 16px; }
    .error-card {
      background: var(--status-danger-soft);
      color: var(--status-danger);
      border: 1px solid rgba(255, 92, 92, 0.25);
      border-radius: var(--r-md);
      padding: 12px 14px;
      font-size: 13px;
    }

    .bottom-spacer { height: 20px; }

    .fixed-cta {
      position: absolute;
      left: 0; right: 0; bottom: 0;
      padding: 12px 16px calc(28px + env(safe-area-inset-bottom));
      background: linear-gradient(180deg, rgba(10, 11, 13, 0) 0%, rgba(10, 11, 13, 0.95) 30%, var(--bg-0) 100%);
      display: flex; gap: 8px;
    }
    .fixed-cta .btn { flex: 1; }
  `],
})
export class DamageReportDetailPage implements OnInit {
  private readonly damageReportService = inject(DamageReportService);
  private readonly toastCtrl = inject(ToastController);
  private readonly router = inject(Router);

  readonly DamageReportStatus = DamageReportStatus;

  readonly id = input.required<string>();
  readonly report = signal<DamageReport | null>(null);
  readonly isLoading = signal(false);
  readonly isAnalyzing = signal(false);
  readonly activePinId = signal<string | number | null>(null);
  readonly sliderPos = signal(55);

  readonly pins = computed<DamagePin[]>(() => {
    const r = this.report();
    if (!r) return [];
    const sideCounters: Record<number, number> = {};
    return r.damageItems.map((item, ix) => {
      const base = PIN_POSITIONS[item.position] ?? { x: 80, y: 150 };
      const n = (sideCounters[item.position] ?? 0);
      sideCounters[item.position] = n + 1;
      const offset = n === 0 ? 0 : (n % 2 === 1 ? 18 * Math.ceil(n / 2) : -18 * (n / 2));
      const isSide = item.position === 2 || item.position === 3;
      return {
        id: item.id,
        label: ix + 1,
        color: severityColor(item.severity),
        x: isSide ? base.x : base.x + offset,
        y: isSide ? base.y + offset : base.y,
      };
    });
  });

  readonly totalCost = computed<number | null>(() => {
    const r = this.report();
    return r?.totalEstimatedCost ?? null;
  });

  readonly firstPair = computed(() => {
    const r = this.report();
    if (!r) return null;
    const withBoth = r.damageItems.find((i) => i.pickupPhotoUrl && i.returnPhotoUrl);
    if (!withBoth) return null;
    return { pickup: withBoth.pickupPhotoUrl!, return: withBoth.returnPhotoUrl! };
  });

  readonly hasPhotoPair = computed(() => this.firstPair() !== null);

  constructor() {
    addIcons({
      chevronBackOutline,
      openOutline,
      sparklesOutline,
      carOutline,
      shieldOutline,
      playOutline,
      arrowUpOutline,
    });
  }

  ngOnInit(): void {
    this.loadReport();
  }

  loadReport(): void {
    this.isLoading.set(true);
    this.damageReportService.getById(this.id()).subscribe({
      next: (report) => {
        this.report.set(report);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  back(): void {
    this.router.navigate(['/tabs/damage-reports']);
  }

  triggerAnalysis(reportId: string): void {
    this.isAnalyzing.set(true);
    this.damageReportService.requestAnalysis(reportId).subscribe({
      next: () => {
        this.isAnalyzing.set(false);
        void this.showToast('AI analiza je pokrenuta. Sačekajte rezultate.');
        this.loadReport();
      },
      error: () => {
        this.isAnalyzing.set(false);
        void this.showToast('Greška pri pokretanju analize.', 'danger');
      },
    });
  }

  activatePin(id: string | number | null): void {
    this.activePinId.update((cur) => (cur === id ? null : id));
  }

  onSlide(ev: Event): void {
    const val = Number((ev.target as HTMLInputElement).value);
    this.sliderPos.set(val);
  }

  bannerVariant(): 'danger' | 'active' | 'pending' {
    const status = this.report()?.status;
    if (status === DamageReportStatus.DamageDetected || status === DamageReportStatus.Failed) return 'danger';
    if (status === DamageReportStatus.Completed || status === DamageReportStatus.NoDamageFound) return 'active';
    return 'pending';
  }

  bannerTitle(r: DamageReport): string {
    switch (r.status) {
      case DamageReportStatus.Pending:        return 'AI analiza spremna za pokretanje';
      case DamageReportStatus.Analyzing:      return 'Analiziram fotografije...';
      case DamageReportStatus.Completed:      return 'Analiza dovršena';
      case DamageReportStatus.NoDamageFound:  return 'Nema oštećenja';
      case DamageReportStatus.DamageDetected: {
        const n = r.damageItems.length;
        return `Pronađeno ${n} oštećenj${n === 1 ? 'e' : 'a'}`;
      }
      case DamageReportStatus.Failed:         return 'Analiza nije uspjela';
      default:                                return 'AI analiza';
    }
  }

  bannerSub(r: DamageReport): string {
    switch (r.status) {
      case DamageReportStatus.Pending:        return 'Pokreni da porediš pickup i povrat fotografije.';
      case DamageReportStatus.Analyzing:      return 'Detektujem razlike između pickupa i povrata.';
      case DamageReportStatus.Completed:      return 'Pregled rezultata ispod.';
      case DamageReportStatus.NoDamageFound:  return 'Vozilo je vraćeno u istom stanju.';
      case DamageReportStatus.DamageDetected: return 'Novonastala u odnosu na pickup fotografije.';
      case DamageReportStatus.Failed:         return 'Pokušaj ponovo ili kontaktiraj podršku.';
      default:                                return '';
    }
  }

  toneFor(status: DamageReportStatus) {
    return damageStatusTone(status);
  }

  statusLabelBs(status: DamageReportStatus): string {
    switch (status) {
      case DamageReportStatus.Pending:         return 'Na čekanju';
      case DamageReportStatus.Analyzing:       return 'Analiziranje';
      case DamageReportStatus.Completed:       return 'Završeno';
      case DamageReportStatus.NoDamageFound:   return 'Bez štete';
      case DamageReportStatus.DamageDetected:  return 'Šteta';
      case DamageReportStatus.Failed:          return 'Greška';
      default:                                 return 'Nepoznato';
    }
  }

  sevColor(severity: DamageSeverity): string {
    return severityColor(severity);
  }

  sevTone(severity: DamageSeverity) {
    return severity === DamageSeverity.Severe ? 'danger' : 'pending';
  }

  severityLabelBs(severity: DamageSeverity): string {
    switch (severity) {
      case DamageSeverity.Minor:     return 'Blago';
      case DamageSeverity.Moderate:  return 'Umjereno';
      case DamageSeverity.Severe:    return 'Ozbiljno';
    }
  }

  private async showToast(message: string, color = 'success'): Promise<void> {
    const toast = await this.toastCtrl.create({
      message, duration: 3000, color, position: 'bottom',
    });
    await toast.present();
  }
}
