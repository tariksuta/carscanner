import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import {
  IonContent,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  InfiniteScrollCustomEvent,
  RefresherCustomEvent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { searchOutline, clipboardOutline, arrowUpOutline, arrowDownOutline } from 'ionicons/icons';
import { InspectionService } from '../../services/inspection.service';
import {
  InspectionStatus,
  InspectionType,
  VehicleInspection,
} from '../../models/inspection.model';
import { StatusBadgeComponent } from '../../../../shared/ui/status-badge.component';
import { VehicleCardComponent } from '../../../../shared/ui/vehicle-card.component';
import { inspectionStatusTone } from '../../../../shared/utils/status-tones';
import { VehicleService } from '../../../vehicles/services/vehicle.service';
import { Vehicle } from '../../../vehicles/models/vehicle.model';

type Segment = 'active' | 'today' | 'done';

@Component({
  selector: 'app-inspection-list',
  imports: [
    DatePipe,
    IonContent,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    StatusBadgeComponent,
    VehicleCardComponent,
  ],
  template: `
    <ion-content [fullscreen]="true" class="ins-list-content">
      <ion-refresher slot="fixed" (ionRefresh)="onRefresh($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      <div class="scroll">
        <header class="head">
          <h1 class="page-title">Inspekcije</h1>
          <button type="button" class="icon-btn" aria-label="Pretrazi">
            <ion-icon name="search-outline" aria-hidden="true"></ion-icon>
          </button>
        </header>

        <div class="segments">
          <div class="segment-track">
            <button
              type="button"
              class="seg"
              [class.active]="segment() === 'active'"
              (click)="setSegment('active')"
            >
              Aktivne
              <span class="seg-count">{{ activeCount() }}</span>
            </button>
            <button
              type="button"
              class="seg"
              [class.active]="segment() === 'today'"
              (click)="setSegment('today')"
            >
              Danas
              <span class="seg-count">{{ todayCount() }}</span>
            </button>
            <button
              type="button"
              class="seg"
              [class.active]="segment() === 'done'"
              (click)="setSegment('done')"
            >
              Završene
              <span class="seg-count">{{ doneCount() }}</span>
            </button>
          </div>
        </div>

        @if (isLoading() && inspections().length === 0) {
          <div class="loading">
            <ion-spinner name="crescent"></ion-spinner>
            <p>Učitavanje inspekcija...</p>
          </div>
        } @else if (filteredInspections().length === 0) {
          <div class="empty">
            <ion-icon name="clipboard-outline" aria-hidden="true"></ion-icon>
            <h2>Nema inspekcija</h2>
            <p>Nema pronađenih inspekcija za ovaj filter.</p>
          </div>
        } @else {
          <div class="cards">
            @for (ins of filteredInspections(); track ins.id) {
              @let inProgress = isInProgress(ins);
              @let photoCount = ins.photos?.length ?? 0;
              <button
                type="button"
                class="card"
                [class.current]="inProgress"
                (click)="openDetail(ins.id)"
              >
                @if (inProgress) {
                  <span class="ribbon">U TOKU</span>
                }
                <div class="card-head">
                  <div class="card-main">
                    <div class="meta-row">
                      <span
                        class="type"
                        [class.type-pickup]="ins.inspectionType === InspectionType.Pickup"
                        [class.type-return]="ins.inspectionType === InspectionType.Return"
                      >
                        <ion-icon
                          [name]="ins.inspectionType === InspectionType.Pickup ? 'arrow-up-outline' : 'arrow-down-outline'"
                          aria-hidden="true"
                        ></ion-icon>
                        {{ ins.inspectionType === InspectionType.Pickup ? 'Preuzimanje' : 'Povrat' }}
                      </span>
                      <span class="mono ins-id">#{{ ins.id.slice(0, 8) }}</span>
                    </div>
                    <app-vehicle-card
                      [vehicle]="vehicleMap().get(ins.vehicleId) ?? null"
                      variant="compact"
                      [loading]="!vehicleMap().has(ins.vehicleId)"
                    />
                    <div class="sub">
                      <span class="mono">Rental #{{ ins.rentalId.slice(0, 8) }}</span>
                    </div>
                  </div>
                  <div class="card-right">
                    <app-status-badge [tone]="toneFor(ins.status)" size="sm">
                      {{ statusLabelBs(ins.status) }}
                    </app-status-badge>
                    <div class="when">{{ ins.createdOnUtc | date:'dd.MM. HH:mm' }}</div>
                  </div>
                </div>

                <div class="photo-progress">
                  <span class="pp-label">Fotografije</span>
                  <span class="pp-bars">
                    @for (ix of [0,1,2,3]; track ix) {
                      <span class="pp-bar" [class.on]="ix < photoCount"></span>
                    }
                  </span>
                  <span class="mono pp-count">{{ photoCount }}/4</span>
                </div>
              </button>
            }
          </div>

          <ion-infinite-scroll [disabled]="!hasMore()" (ionInfinite)="onLoadMore($event)">
            <ion-infinite-scroll-content loadingText="Učitavanje..."></ion-infinite-scroll-content>
          </ion-infinite-scroll>
        }

        <div class="tab-bar-spacer"></div>
      </div>
    </ion-content>
  `,
  styles: [`
    ion-content.ins-list-content { --background: var(--bg-0); }

    .scroll { padding-top: 8px; }

    .head {
      padding: 8px 20px 4px;
      display: flex; align-items: center; justify-content: space-between;
    }
    .page-title {
      font-family: var(--font-display);
      font-size: 30px; font-weight: 700;
      letter-spacing: -0.03em;
      color: var(--text-primary);
      margin: 0;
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

    .segments { padding: 12px 20px; }
    .segment-track {
      background: var(--bg-2);
      border-radius: 999px;
      padding: 4px;
      display: flex;
      border: 1px solid var(--border-subtle);
    }
    .seg {
      flex: 1;
      height: 34px;
      border-radius: 999px;
      border: none;
      background: transparent;
      color: var(--text-tertiary);
      font-family: var(--font-text);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      gap: 6px;
    }
    .seg.active {
      background: var(--bg-4);
      color: var(--text-primary);
    }
    .seg-count { font-size: 11px; opacity: 0.6; }

    .loading {
      padding: 48px 0;
      display: flex; flex-direction: column; align-items: center; gap: 8px;
      color: var(--text-secondary);
    }
    .empty {
      padding: 64px 24px;
      text-align: center;
      color: var(--text-tertiary);
    }
    .empty ion-icon { font-size: 56px; color: var(--text-quaternary); }
    .empty h2 { font-size: 16px; color: var(--text-primary); margin: 12px 0 4px; }
    .empty p { font-size: 13px; margin: 0; }

    .cards {
      padding: 4px 20px;
      display: flex; flex-direction: column; gap: 10px;
    }
    .card {
      position: relative;
      background: var(--bg-2);
      border-radius: var(--r-lg);
      padding: 16px;
      border: 1px solid var(--border-subtle);
      cursor: pointer;
      text-align: left;
      width: 100%;
      color: inherit;
      font-family: inherit;
    }
    .card.current {
      border-color: var(--accent);
      box-shadow: 0 0 0 4px rgba(216, 255, 60, 0.1);
    }
    .ribbon {
      position: absolute;
      top: -8px; left: 16px;
      padding: 2px 8px;
      border-radius: 4px;
      background: var(--accent);
      color: var(--accent-ink);
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.05em;
    }

    .card-head {
      display: flex; align-items: flex-start; justify-content: space-between;
      gap: 12px;
    }
    .card-main { flex: 1; min-width: 0; }
    .card-right {
      display: flex; flex-direction: column; align-items: flex-end; gap: 6px;
      flex-shrink: 0;
    }
    .when { font-size: 11px; color: var(--text-tertiary); }

    .meta-row {
      display: flex; align-items: center; gap: 8px;
      margin-bottom: 4px;
    }
    .type {
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      display: inline-flex; align-items: center; gap: 4px;
    }
    .type ion-icon { font-size: 12px; }
    .type-pickup { color: var(--accent); }
    .type-return { color: var(--status-info); }
    .ins-id { font-size: 10px; color: var(--text-tertiary); }

    .card-main app-vehicle-card { display: block; margin: 6px 0 4px; }
    .sub {
      font-size: 12px; color: var(--text-secondary);
      display: flex; align-items: center; gap: 8px;
      margin-top: 2px;
    }

    .photo-progress {
      display: flex; align-items: center; gap: 10px;
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid var(--border-subtle);
    }
    .pp-label {
      font-size: 11px; color: var(--text-tertiary);
      font-weight: 600; letter-spacing: 0.04em;
    }
    .pp-bars { display: flex; gap: 4px; flex: 1; }
    .pp-bar {
      flex: 1; height: 4px; border-radius: 2px;
      background: var(--bg-4);
    }
    .pp-bar.on { background: var(--accent); }
    .pp-count {
      font-size: 11px; color: var(--text-secondary);
      font-weight: 600;
    }

    .tab-bar-spacer { height: 120px; }
  `],
})
export class InspectionListPage implements OnInit {
  private readonly inspectionService = inject(InspectionService);
  private readonly vehicleService = inject(VehicleService);
  private readonly router = inject(Router);

  readonly InspectionStatus = InspectionStatus;
  readonly InspectionType = InspectionType;

  readonly inspections = signal<VehicleInspection[]>([]);
  readonly isLoading = signal(false);
  readonly hasMore = signal(true);
  readonly currentPage = signal(1);
  readonly segment = signal<Segment>('active');
  readonly vehicleMap = signal<Map<string, Vehicle>>(new Map());

  readonly activeCount = computed(
    () => this.inspections().filter((i) => i.status !== InspectionStatus.Completed).length,
  );
  readonly todayCount = computed(() => this.inspections().filter((i) => isToday(i.createdOnUtc)).length);
  readonly doneCount = computed(
    () => this.inspections().filter((i) => i.status === InspectionStatus.Completed).length,
  );

  readonly filteredInspections = computed(() => {
    const all = this.inspections();
    switch (this.segment()) {
      case 'active': return all.filter((i) => i.status !== InspectionStatus.Completed);
      case 'today':  return all.filter((i) => isToday(i.createdOnUtc));
      case 'done':   return all.filter((i) => i.status === InspectionStatus.Completed);
    }
  });

  constructor() {
    addIcons({ searchOutline, clipboardOutline, arrowUpOutline, arrowDownOutline });
  }

  ngOnInit(): void {
    this.loadInspections();
  }

  setSegment(s: Segment): void {
    this.segment.set(s);
  }

  private hydrateVehicles(inspections: VehicleInspection[]): void {
    const existing = this.vehicleMap();
    const missing = inspections
      .map((i) => i.vehicleId)
      .filter((id) => !!id && !existing.has(id));
    if (missing.length === 0) return;
    this.vehicleService.getByIds(missing).subscribe((fetched) => {
      this.vehicleMap.update((prev) => {
        const next = new Map(prev);
        fetched.forEach((v, id) => next.set(id, v));
        return next;
      });
    });
  }

  loadInspections(): void {
    this.isLoading.set(true);
    this.inspectionService.getAll({ page: 1, pageSize: 15 }).subscribe({
      next: (result) => {
        this.inspections.set(result.items);
        this.hasMore.set(result.hasNextPage);
        this.currentPage.set(1);
        this.hydrateVehicles(result.items);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  onRefresh(event: RefresherCustomEvent): void {
    this.currentPage.set(1);
    this.inspectionService.getAll({ page: 1, pageSize: 15 }).subscribe({
      next: (result) => {
        this.inspections.set(result.items);
        this.hasMore.set(result.hasNextPage);
        this.hydrateVehicles(result.items);
        event.target.complete();
      },
      error: () => event.target.complete(),
    });
  }

  onLoadMore(event: InfiniteScrollCustomEvent): void {
    const next = this.currentPage() + 1;
    this.inspectionService.getAll({ page: next, pageSize: 15 }).subscribe({
      next: (result) => {
        this.inspections.update((prev) => [...prev, ...result.items]);
        this.hasMore.set(result.hasNextPage);
        this.currentPage.set(next);
        this.hydrateVehicles(result.items);
        event.target.complete();
      },
      error: () => event.target.complete(),
    });
  }

  openDetail(id: string): void {
    this.router.navigate(['/tabs/inspections', id]);
  }

  isInProgress(ins: VehicleInspection): boolean {
    return ins.status === InspectionStatus.InProgress || ins.status === InspectionStatus.PhotosUploaded;
  }

  toneFor(status: InspectionStatus) {
    return inspectionStatusTone(status);
  }

  statusLabelBs(status: InspectionStatus): string {
    switch (status) {
      case InspectionStatus.Pending:        return 'Na čekanju';
      case InspectionStatus.InProgress:     return 'U toku';
      case InspectionStatus.PhotosUploaded: return 'Fotografije';
      case InspectionStatus.Completed:      return 'Završena';
      default:                              return 'Nepoznato';
    }
  }
}

function isToday(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return d.getFullYear() === now.getFullYear()
    && d.getMonth() === now.getMonth()
    && d.getDate() === now.getDate();
}
