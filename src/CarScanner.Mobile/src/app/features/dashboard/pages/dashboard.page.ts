import { Component, OnInit, Pipe, PipeTransform, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import {
  IonContent,
  IonIcon,
  IonSpinner,
  IonRefresher,
  IonRefresherContent,
  RefresherCustomEvent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  notificationsOutline,
  cameraOutline,
  clipboardOutline,
  carOutline,
  shieldOutline,
  warningOutline,
  chevronForwardOutline,
  sparklesOutline,
  logOutOutline,
} from 'ionicons/icons';
import { forkJoin } from 'rxjs';
import { AuthStore } from '../../../core/auth/store/auth.store';
import { VehicleService } from '../../vehicles/services/vehicle.service';
import { RentalService } from '../../rentals/services/rental.service';
import { InspectionService } from '../../inspections/services/inspection.service';
import { DamageReportService } from '../../damage-reports/services/damage-report.service';
import { Rental, RentalStatus } from '../../rentals/models/rental.model';
import { DamageReport, DamageReportStatus } from '../../damage-reports/models/damage-report.model';
import { StatusBadgeComponent } from '../../../shared/ui/status-badge.component';
import { CarTopDownComponent } from '../../../shared/ui/car-top-down.component';
import { rentalStatusLabelBs, rentalStatusTone } from '../../../shared/utils/status-tones';

@Pipe({ name: 'rentalStatus', standalone: true })
export class RentalStatusPipe implements PipeTransform {
  transform(status: RentalStatus): string {
    return rentalStatusLabelBs(status);
  }
}

@Component({
  selector: 'app-dashboard',
  imports: [
    DatePipe,
    IonContent,
    IonIcon,
    IonSpinner,
    IonRefresher,
    IonRefresherContent,
    StatusBadgeComponent,
    CarTopDownComponent,
    RentalStatusPipe,
  ],
  template: `
    <ion-content [fullscreen]="true" class="dash-content">
      <ion-refresher slot="fixed" (ionRefresh)="onRefresh($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      <div class="scroll">
        <header class="top-bar">
          <div class="user">
            <div class="avatar">{{ initials() }}</div>
            <div>
              <div class="greeting">Dobro jutro,</div>
              <div class="name">{{ firstName() }}</div>
            </div>
          </div>
          <div class="top-actions">
            <button type="button" class="icon-btn" aria-label="Obavijesti">
              <ion-icon name="notifications-outline" aria-hidden="true"></ion-icon>
              @if (hasUnreadAlert()) {
                <span class="alert-dot" aria-hidden="true"></span>
              }
            </button>
            <button type="button" class="icon-btn" (click)="logout()" aria-label="Odjavi se">
              <ion-icon name="log-out-outline" aria-hidden="true"></ion-icon>
            </button>
          </div>
        </header>

        @if (isLoading()) {
          <div class="loading"><ion-spinner name="crescent"></ion-spinner></div>
        } @else {
          <!-- Hero next-rental card -->
          <section class="hero-section">
            @if (nextRental(); as hero) {
              <div class="hero-card" (click)="openRental(hero)">
                <div class="hero-decor" aria-hidden="true">
                  <app-car-top-down [size]="160" stroke="var(--accent-ink)" [strokeWidth]="1.5" />
                </div>
                <div class="hero-eyebrow">Sljedeći rental</div>
                <div class="hero-title">Rental #{{ hero.id.slice(0, 8) }}</div>
                <div class="hero-meta">
                  <span class="mono pill-dark">{{ hero.status | rentalStatus }}</span>
                  <span>Povrat: {{ hero.expectedReturnDate | date:'dd.MM. HH:mm' }}</span>
                </div>
                <div class="hero-cta">
                  <ion-icon name="camera-outline" aria-hidden="true"></ion-icon>
                  Započni inspekciju
                </div>
              </div>
            } @else {
              <div class="hero-card hero-empty">
                <div class="hero-eyebrow">Nema aktivnog rentala</div>
                <div class="hero-title">Sve je pod kontrolom</div>
                <div class="hero-meta">
                  <span>Nova inspekcija će se pojaviti ovdje kad bude spremna za preuzimanje.</span>
                </div>
              </div>
            }
          </section>

          <!-- 2x2 stats grid -->
          <section class="stats">
            <button type="button" class="stat" (click)="navigate('/tabs/inspections')">
              <div class="stat-head">
                <span class="stat-icon accent"><ion-icon name="clipboard-outline"></ion-icon></span>
              </div>
              <div class="stat-value">{{ totalInspections() }}</div>
              <div class="stat-label">Inspekcije</div>
            </button>

            <button type="button" class="stat" (click)="navigate('/tabs/rentals')">
              <div class="stat-head">
                <span class="stat-icon"><ion-icon name="car-outline"></ion-icon></span>
              </div>
              <div class="stat-value">{{ activeRentals() }}</div>
              <div class="stat-label">Aktivni rentali</div>
            </button>

            <button type="button" class="stat" (click)="navigate('/tabs/vehicles')">
              <div class="stat-head">
                <span class="stat-icon"><ion-icon name="car-outline"></ion-icon></span>
              </div>
              <div class="stat-value">{{ totalVehicles() }}</div>
              <div class="stat-label">Vozila</div>
            </button>

            <button type="button" class="stat" (click)="navigate('/tabs/damage-reports')">
              <div class="stat-head">
                <span class="stat-icon"><ion-icon name="warning-outline"></ion-icon></span>
              </div>
              <div class="stat-value">{{ totalDamageReports() }}</div>
              <div class="stat-label">Izvještaji</div>
            </button>
          </section>

          <!-- Recent rentals -->
          @if (recentRentals().length > 0) {
            <section class="list-section">
              <div class="list-head">
                <div class="list-title">Nedavni rentali</div>
                <button type="button" class="list-link" (click)="navigate('/tabs/rentals')">
                  Svi &rarr;
                </button>
              </div>
              <div class="list">
                @for (rental of recentRentals(); track rental.id) {
                  <button type="button" class="rental-row" (click)="openRental(rental)">
                    <span class="rental-icon"><ion-icon name="car-outline"></ion-icon></span>
                    <div class="rental-body">
                      <div class="rental-title">Rental #{{ rental.id.slice(0, 8) }}</div>
                      <div class="rental-meta">
                        <span>Povrat: {{ rental.expectedReturnDate | date:'dd.MM.yyyy' }}</span>
                      </div>
                    </div>
                    <div class="rental-right">
                      <app-status-badge [tone]="toneFor(rental.status)" size="sm">
                        {{ rental.status | rentalStatus }}
                      </app-status-badge>
                    </div>
                  </button>
                }
              </div>
            </section>
          }

          <!-- AI banner (only if an active damage report with detected damage exists) -->
          @if (damageAlert(); as alert) {
            <section class="ai-section">
              <button type="button" class="ai-banner" (click)="openDamageReport(alert)">
                <span class="ai-icon"><ion-icon name="sparkles-outline"></ion-icon></span>
                <span class="ai-body">
                  <span class="ai-title">AI je pronašao oštećenja</span>
                  <span class="ai-meta">
                    {{ alert.damageItems.length }} stavk{{ alert.damageItems.length === 1 ? 'a' : 'i' }}
                    @if (alert.totalEstimatedCost) {
                      &nbsp;·&nbsp;~{{ alert.totalEstimatedCost }} KM
                    }
                  </span>
                </span>
                <ion-icon class="ai-chevron" name="chevron-forward-outline" aria-hidden="true"></ion-icon>
              </button>
            </section>
          }
        }

        <div class="tab-bar-spacer"></div>
      </div>
    </ion-content>
  `,
  styles: [`
    ion-content.dash-content { --background: var(--bg-0); }

    .scroll {
      padding: 8px 0 0;
    }

    .top-bar {
      padding: 8px 20px 20px;
      display: flex; align-items: center; justify-content: space-between;
    }
    .user { display: flex; align-items: center; gap: 10px; }
    .avatar {
      width: 40px; height: 40px; border-radius: 999px;
      background: linear-gradient(135deg, #D8FF3C 0%, #3BD4A0 100%);
      color: var(--accent-ink);
      font-weight: 700; font-size: 14px;
      display: flex; align-items: center; justify-content: center;
    }
    .greeting { font-size: 12px; color: var(--text-tertiary); }
    .name { font-size: 15px; font-weight: 600; color: var(--text-primary); }

    .top-actions { display: flex; gap: 8px; }
    .icon-btn {
      width: 40px; height: 40px; border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--bg-2);
      color: var(--text-primary);
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      position: relative;
    }
    .icon-btn ion-icon { font-size: 18px; }
    .alert-dot {
      position: absolute; top: 9px; right: 10px;
      width: 8px; height: 8px; border-radius: 999px;
      background: var(--status-danger);
      border: 1.5px solid var(--bg-2);
    }

    .loading {
      padding: 48px 0;
      display: flex; justify-content: center;
    }

    .hero-section { padding: 0 20px 16px; }
    .hero-card {
      border-radius: var(--r-lg);
      padding: 18px;
      position: relative;
      overflow: hidden;
      background: linear-gradient(135deg, #D8FF3C 0%, #A5E600 100%);
      color: var(--accent-ink);
      cursor: pointer;
      box-shadow: 0 14px 30px rgba(216, 255, 60, 0.18);
      text-align: left;
      border: none;
      display: block;
      width: 100%;
    }
    .hero-card.hero-empty {
      background: var(--bg-2);
      color: var(--text-primary);
      box-shadow: none;
      border: 1px solid var(--border);
    }
    .hero-decor {
      position: absolute; right: -30px; top: -40px; opacity: 0.15;
      pointer-events: none;
    }
    .hero-eyebrow {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }
    .hero-empty .hero-eyebrow { color: var(--text-tertiary); }
    .hero-title {
      font-family: var(--font-display);
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -0.02em;
      margin-top: 4px;
    }
    .hero-meta {
      display: flex; align-items: center; gap: 8px;
      margin-top: 2px;
      font-size: 13px;
      flex-wrap: wrap;
    }
    .hero-empty .hero-meta { color: var(--text-secondary); margin-top: 6px; }
    .pill-dark {
      padding: 2px 6px;
      background: rgba(10, 11, 13, 0.15);
      border-radius: 4px;
      font-size: 11px;
    }
    .hero-cta {
      margin-top: 16px;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      height: 40px;
      padding: 0 16px;
      border-radius: 999px;
      background: var(--accent-ink);
      color: var(--accent);
      font-size: 13px;
      font-weight: 600;
    }
    .hero-cta ion-icon { font-size: 16px; }

    .stats {
      padding: 0 20px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .stat {
      background: var(--bg-2);
      border-radius: var(--r-md);
      padding: 14px;
      border: 1px solid var(--border-subtle);
      display: flex; flex-direction: column; gap: 8px;
      min-height: 104px;
      text-align: left;
      cursor: pointer;
      color: inherit;
      font-family: inherit;
    }
    .stat-head { display: flex; align-items: center; justify-content: space-between; }
    .stat-icon {
      width: 30px; height: 30px; border-radius: 8px;
      background: var(--bg-3);
      color: var(--text-secondary);
      display: flex; align-items: center; justify-content: center;
    }
    .stat-icon.accent { background: var(--accent-soft); color: var(--accent); }
    .stat-icon ion-icon { font-size: 16px; }
    .stat-value {
      font-family: var(--font-display);
      font-size: 28px; font-weight: 700;
      letter-spacing: -0.03em; line-height: 1;
      color: var(--text-primary);
    }
    .stat-label {
      font-size: 12px;
      color: var(--text-secondary);
      margin-top: 4px;
    }

    .list-section { padding: 24px 20px 0; }
    .list-head {
      display: flex; align-items: center; justify-content: space-between;
      margin-bottom: 12px;
    }
    .list-title { font-size: 14px; font-weight: 600; color: var(--text-primary); }
    .list-link {
      background: transparent; border: none;
      color: var(--text-secondary);
      font-size: 13px; cursor: pointer;
      font-family: inherit;
    }
    .list { display: flex; flex-direction: column; gap: 8px; }
    .rental-row {
      display: flex; align-items: center; gap: 12px;
      padding: 14px 16px;
      border-radius: var(--r-md);
      background: var(--bg-2);
      border: 1px solid var(--border-subtle);
      cursor: pointer;
      text-align: left;
      width: 100%;
      color: inherit;
      font-family: inherit;
    }
    .rental-icon {
      width: 44px; height: 44px; border-radius: 10px;
      background: var(--bg-3);
      color: var(--text-secondary);
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .rental-icon ion-icon { font-size: 22px; }
    .rental-body { flex: 1; min-width: 0; }
    .rental-title {
      font-size: 14px; font-weight: 600;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      color: var(--text-primary);
    }
    .rental-meta {
      font-size: 12px; color: var(--text-tertiary);
      margin-top: 2px;
    }
    .rental-right {
      display: flex; flex-direction: column; align-items: flex-end; gap: 4px;
      flex-shrink: 0;
    }

    .ai-section { padding: 20px 20px 0; }
    .ai-banner {
      display: flex; align-items: center; gap: 12px;
      width: 100%;
      padding: 16px;
      border-radius: var(--r-lg);
      background: var(--bg-2);
      border: 1px solid var(--border);
      cursor: pointer;
      text-align: left;
      color: inherit;
      font-family: inherit;
    }
    .ai-icon {
      width: 44px; height: 44px; border-radius: 12px;
      background: var(--status-danger-soft);
      color: var(--status-danger);
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .ai-icon ion-icon { font-size: 22px; }
    .ai-body { display: flex; flex-direction: column; flex: 1; }
    .ai-title { font-size: 14px; font-weight: 600; color: var(--text-primary); }
    .ai-meta { font-size: 12px; color: var(--text-secondary); margin-top: 2px; }
    .ai-chevron { color: var(--text-tertiary); font-size: 18px; }

    .tab-bar-spacer { height: 120px; }
  `],
})
export class DashboardPage implements OnInit {
  readonly authStore = inject(AuthStore);
  private readonly vehicleService = inject(VehicleService);
  private readonly rentalService = inject(RentalService);
  private readonly inspectionService = inject(InspectionService);
  private readonly damageReportService = inject(DamageReportService);
  private readonly router = inject(Router);

  readonly isLoading = signal(false);
  readonly totalVehicles = signal(0);
  readonly activeRentals = signal(0);
  readonly totalInspections = signal(0);
  readonly totalDamageReports = signal(0);
  readonly recentRentals = signal<Rental[]>([]);
  readonly damageAlert = signal<DamageReport | null>(null);

  readonly firstName = computed(() => this.authStore.user()?.firstName ?? 'Korisnik');
  readonly initials = computed(() => {
    const u = this.authStore.user();
    const first = u?.firstName?.[0] ?? '';
    const last = u?.lastName?.[0] ?? '';
    return (first + last).toUpperCase() || 'CS';
  });

  readonly nextRental = computed<Rental | null>(() => {
    const priority = [RentalStatus.PickupInProgress, RentalStatus.Pending, RentalStatus.ReturnInProgress];
    for (const status of priority) {
      const found = this.recentRentals().find((r) => r.status === status);
      if (found) return found;
    }
    return null;
  });

  readonly hasUnreadAlert = computed(() => this.damageAlert() !== null);

  constructor() {
    addIcons({
      notificationsOutline,
      cameraOutline,
      clipboardOutline,
      carOutline,
      shieldOutline,
      warningOutline,
      chevronForwardOutline,
      sparklesOutline,
      logOutOutline,
    });
  }

  ngOnInit(): void {
    this.loadData();
  }

  loadData(onDone?: () => void): void {
    this.isLoading.set(true);
    forkJoin({
      vehicles: this.vehicleService.getAll({ page: 1, pageSize: 1 }),
      rentals: this.rentalService.getAll({ page: 1, pageSize: 5 }),
      inspections: this.inspectionService.getAll({ page: 1, pageSize: 1 }),
      damageReports: this.damageReportService.getAll({ page: 1, pageSize: 5 }),
    }).subscribe({
      next: ({ vehicles, rentals, inspections, damageReports }) => {
        this.totalVehicles.set(vehicles.totalCount);
        this.activeRentals.set(rentals.totalCount);
        this.totalInspections.set(inspections.totalCount);
        this.totalDamageReports.set(damageReports.totalCount);
        this.recentRentals.set(rentals.items);
        this.damageAlert.set(
          damageReports.items.find((r) => r.status === DamageReportStatus.DamageDetected) ?? null,
        );
        this.isLoading.set(false);
        onDone?.();
      },
      error: () => {
        this.isLoading.set(false);
        onDone?.();
      },
    });
  }

  onRefresh(event: RefresherCustomEvent): void {
    this.loadData(() => event.target.complete());
  }

  navigate(path: string): void {
    this.router.navigate([path]);
  }

  openRental(rental: Rental): void {
    this.router.navigate(['/tabs/rentals', rental.id]);
  }

  openDamageReport(report: DamageReport): void {
    this.router.navigate(['/tabs/damage-reports', report.id]);
  }

  logout(): void {
    this.authStore.logout();
  }

  toneFor(status: RentalStatus) {
    return rentalStatusTone(status);
  }
}
