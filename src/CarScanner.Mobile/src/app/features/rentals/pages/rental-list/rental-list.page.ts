import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonList,
  IonItem,
  IonLabel,
  IonBadge,
  IonSpinner,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonSegment,
  IonSegmentButton,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  carOutline,
  calendarOutline,
  personOutline,
  swapHorizontalOutline,
} from 'ionicons/icons';
import { RentalService } from '../../services/rental.service';
import { Rental, RentalStatus, RENTAL_STATUS_LABELS } from '../../models/rental.model';
import { VehicleService } from '../../../vehicles/services/vehicle.service';
import { Vehicle } from '../../../vehicles/models/vehicle.model';
import { VehicleCardComponent } from '../../../../shared/ui';

@Component({
  selector: 'app-rental-list',
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title>Rentali</ion-title>
      </ion-toolbar>
      <ion-toolbar>
        <ion-segment [value]="statusFilter()" (ionChange)="onFilterChange($event)">
          <ion-segment-button value="all">
            <ion-label>Svi</ion-label>
          </ion-segment-button>
          <ion-segment-button value="active">
            <ion-label>Aktivni</ion-label>
          </ion-segment-button>
          <ion-segment-button value="completed">
            <ion-label>Zavrseni</ion-label>
          </ion-segment-button>
        </ion-segment>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="onRefresh($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      @if (isLoading() && rentals().length === 0) {
        <div class="ion-text-center ion-padding" style="margin-top: 3rem;">
          <ion-spinner name="crescent"></ion-spinner>
          <p>Ucitavanje rentala...</p>
        </div>
      } @else if (filteredRentals().length === 0) {
        <div class="ion-text-center ion-padding" style="margin-top: 3rem;">
          <ion-icon name="car-outline" style="font-size: 64px; color: var(--ion-color-medium);"></ion-icon>
          <h2>Nema rentala</h2>
          <p>Nema pronadjenih rentala za odabrani filter.</p>
        </div>
      } @else {
        <ion-list>
          @for (rental of filteredRentals(); track rental.id) {
            <ion-item button detail (click)="openDetail(rental.id)" class="rental-row">
              <ion-label>
                <app-vehicle-card
                  [vehicle]="vehicleMap().get(rental.vehicleId) ?? null"
                  variant="compact"
                  [loading]="!vehicleMap().has(rental.vehicleId)"
                />
                <div class="rental-meta">
                  <p>
                    <ion-icon name="calendar-outline"></ion-icon>
                    Povrat: {{ rental.expectedReturnDate | date:'dd.MM.yyyy' }}
                  </p>
                  @if (rental.pickupDate) {
                    <p>Preuzeto: {{ rental.pickupDate | date:'dd.MM.yyyy' }}</p>
                  }
                  <p class="rental-id">#{{ rental.id.slice(0, 8) }}</p>
                </div>
              </ion-label>
              <ion-badge slot="end" [color]="getStatusColor(rental.status)">
                {{ getStatusLabel(rental.status) }}
              </ion-badge>
            </ion-item>
          }
        </ion-list>

        <ion-infinite-scroll
          [disabled]="!hasMore()"
          (ionInfinite)="onLoadMore($event)"
        >
          <ion-infinite-scroll-content loadingText="Ucitavanje...">
          </ion-infinite-scroll-content>
        </ion-infinite-scroll>
      }
    </ion-content>
  `,
  styles: [`
    .rental-row ion-label {
      padding: 8px 0;
    }

    .rental-meta {
      margin-top: 8px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .rental-meta p {
      margin: 0;
      font-size: 12px;
      color: var(--ion-color-medium);
    }

    .rental-meta p ion-icon {
      font-size: 13px;
      vertical-align: middle;
      margin-right: 3px;
    }

    .rental-meta .rental-id {
      font-family: var(--font-mono, monospace);
      font-size: 11px;
      opacity: 0.7;
    }
  `],
  imports: [
    DatePipe,
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
    IonList,
    IonItem,
    IonLabel,
    IonBadge,
    IonSpinner,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonSegment,
    IonSegmentButton,
    VehicleCardComponent,
  ],
})
export class RentalListPage {
  private readonly rentalService = inject(RentalService);
  private readonly vehicleService = inject(VehicleService);
  private readonly router = inject(Router);

  rentals = signal<Rental[]>([]);
  isLoading = signal(false);
  hasMore = signal(true);
  currentPage = signal(1);
  statusFilter = signal<string>('all');

  filteredRentals = signal<Rental[]>([]);
  vehicleMap = signal<Map<string, Vehicle>>(new Map());

  constructor() {
    addIcons({ carOutline, calendarOutline, personOutline, swapHorizontalOutline });
    this.loadRentals();
  }

  private hydrateVehicles(rentals: Rental[]): void {
    const existing = this.vehicleMap();
    const missing = rentals
      .map((r) => r.vehicleId)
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

  loadRentals(append = false): void {
    this.isLoading.set(true);

    this.rentalService.getAll({
      page: this.currentPage(),
      pageSize: 15,
    }).subscribe({
      next: (result) => {
        if (append) {
          this.rentals.update((prev) => [...prev, ...result.items]);
        } else {
          this.rentals.set(result.items);
        }
        this.hasMore.set(result.hasNextPage);
        this.applyFilter();
        this.hydrateVehicles(result.items);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
  }

  onFilterChange(event: any): void {
    this.statusFilter.set(event.detail.value);
    this.applyFilter();
  }

  applyFilter(): void {
    const filter = this.statusFilter();
    const all = this.rentals();

    if (filter === 'all') {
      this.filteredRentals.set(all);
    } else if (filter === 'active') {
      this.filteredRentals.set(
        all.filter((r) =>
          [RentalStatus.Pending, RentalStatus.PickupInProgress, RentalStatus.Active, RentalStatus.ReturnInProgress].includes(r.status)
        )
      );
    } else if (filter === 'completed') {
      this.filteredRentals.set(
        all.filter((r) => [RentalStatus.Completed, RentalStatus.Cancelled].includes(r.status))
      );
    }
  }

  onRefresh(event: any): void {
    this.currentPage.set(1);
    this.rentalService.getAll({ page: 1, pageSize: 15 }).subscribe({
      next: (result) => {
        this.rentals.set(result.items);
        this.hasMore.set(result.hasNextPage);
        this.applyFilter();
        this.hydrateVehicles(result.items);
        event.target.complete();
      },
      error: () => event.target.complete(),
    });
  }

  onLoadMore(event: any): void {
    this.currentPage.update((p) => p + 1);
    this.rentalService.getAll({ page: this.currentPage(), pageSize: 15 }).subscribe({
      next: (result) => {
        this.rentals.update((prev) => [...prev, ...result.items]);
        this.hasMore.set(result.hasNextPage);
        this.applyFilter();
        this.hydrateVehicles(result.items);
        event.target.complete();
      },
      error: () => event.target.complete(),
    });
  }

  openDetail(id: string): void {
    this.router.navigate(['/tabs/rentals', id]);
  }

  getStatusLabel(status: RentalStatus): string {
    return RENTAL_STATUS_LABELS[status] ?? 'Unknown';
  }

  getStatusColor(status: RentalStatus): string {
    const colors: Record<RentalStatus, string> = {
      [RentalStatus.Pending]: 'medium',
      [RentalStatus.PickupInProgress]: 'warning',
      [RentalStatus.Active]: 'success',
      [RentalStatus.ReturnInProgress]: 'tertiary',
      [RentalStatus.Completed]: 'primary',
      [RentalStatus.Cancelled]: 'danger',
    };
    return colors[status] ?? 'medium';
  }
}
