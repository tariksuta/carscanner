import { Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonSearchbar,
  IonList,
  IonItem,
  IonLabel,
  IonBadge,
  IonThumbnail,
  IonSpinner,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  carSportOutline,
  speedometerOutline,
  colorPaletteOutline,
} from 'ionicons/icons';
import { VehicleService } from '../../services/vehicle.service';
import { Vehicle, VEHICLE_STATUS_LABELS, VehicleStatus } from '../../models/vehicle.model';

@Component({
  selector: 'app-vehicle-list',
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title>Vozila</ion-title>
      </ion-toolbar>
      <ion-toolbar>
        <ion-searchbar
          placeholder="Pretrazi vozila..."
          [debounce]="400"
          (ionInput)="onSearch($event)"
        ></ion-searchbar>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="onRefresh($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      @if (isLoading() && vehicles().length === 0) {
        <div class="ion-text-center ion-padding" style="margin-top: 3rem;">
          <ion-spinner name="crescent"></ion-spinner>
          <p>Ucitavanje vozila...</p>
        </div>
      } @else if (vehicles().length === 0) {
        <div class="ion-text-center ion-padding" style="margin-top: 3rem;">
          <ion-icon name="car-sport-outline" class="empty-icon"></ion-icon>
          <h2>Nema vozila</h2>
          <p>Nema pronadjenih vozila za zadanu pretragu.</p>
        </div>
      } @else {
        <ion-list>
          @for (vehicle of vehicles(); track vehicle.id) {
            <ion-item button detail (click)="openDetail(vehicle.id)">
              @if (vehicle.primaryImageUrl) {
                <ion-thumbnail slot="start">
                  <img [src]="vehicle.primaryImageUrl" [alt]="vehicle.brand + ' ' + vehicle.model" />
                </ion-thumbnail>
              } @else {
                <ion-thumbnail slot="start" class="no-image">
                  <ion-icon name="car-sport-outline"></ion-icon>
                </ion-thumbnail>
              }
              <ion-label>
                <h2>{{ vehicle.brand }} {{ vehicle.model }}</h2>
                <h3>{{ vehicle.licensePlate }} &middot; {{ vehicle.year }}</h3>
                <p>
                  <ion-icon name="speedometer-outline"></ion-icon>
                  {{ vehicle.currentMileage | number }} km
                  &nbsp;&middot;&nbsp;
                  <ion-icon name="color-palette-outline"></ion-icon>
                  {{ vehicle.color }}
                </p>
              </ion-label>
              <ion-badge slot="end" [color]="getStatusColor(vehicle.status)">
                {{ getStatusLabel(vehicle.status) }}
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
    .empty-icon {
      font-size: 64px;
      color: var(--ion-color-medium);
    }

    .no-image {
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--ion-color-light);
      border-radius: 8px;
    }

    .no-image ion-icon {
      font-size: 28px;
      color: var(--ion-color-medium);
    }

    ion-item h2 {
      font-weight: 600;
    }

    ion-item p ion-icon {
      font-size: 14px;
      vertical-align: middle;
      margin-right: 2px;
    }
  `],
  imports: [
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
    IonSearchbar,
    IonList,
    IonItem,
    IonLabel,
    IonBadge,
    IonThumbnail,
    IonSpinner,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    DecimalPipe,
  ],
})
export class VehicleListPage {
  private readonly vehicleService = inject(VehicleService);
  private readonly router = inject(Router);

  vehicles = signal<Vehicle[]>([]);
  isLoading = signal(false);
  hasMore = signal(true);
  currentPage = signal(1);
  searchTerm = signal('');

  constructor() {
    addIcons({ carSportOutline, speedometerOutline, colorPaletteOutline });
    this.loadVehicles();
  }

  loadVehicles(append = false): void {
    this.isLoading.set(true);

    this.vehicleService.getAll({
      page: this.currentPage(),
      pageSize: 15,
      search: this.searchTerm() || undefined,
    }).subscribe({
      next: (result) => {
        if (append) {
          this.vehicles.update((prev) => [...prev, ...result.items]);
        } else {
          this.vehicles.set(result.items);
        }
        this.hasMore.set(result.hasNextPage);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
  }

  onSearch(event: any): void {
    this.searchTerm.set(event.target.value ?? '');
    this.currentPage.set(1);
    this.loadVehicles();
  }

  onRefresh(event: any): void {
    this.currentPage.set(1);
    this.vehicleService.getAll({
      page: 1,
      pageSize: 15,
      search: this.searchTerm() || undefined,
    }).subscribe({
      next: (result) => {
        this.vehicles.set(result.items);
        this.hasMore.set(result.hasNextPage);
        event.target.complete();
      },
      error: () => {
        event.target.complete();
      },
    });
  }

  onLoadMore(event: any): void {
    this.currentPage.update((p) => p + 1);
    this.vehicleService.getAll({
      page: this.currentPage(),
      pageSize: 15,
      search: this.searchTerm() || undefined,
    }).subscribe({
      next: (result) => {
        this.vehicles.update((prev) => [...prev, ...result.items]);
        this.hasMore.set(result.hasNextPage);
        event.target.complete();
      },
      error: () => {
        event.target.complete();
      },
    });
  }

  openDetail(id: string): void {
    this.router.navigate(['/tabs/vehicles', id]);
  }

  getStatusLabel(status: VehicleStatus): string {
    return VEHICLE_STATUS_LABELS[status] ?? 'Unknown';
  }

  getStatusColor(status: VehicleStatus): string {
    const colors: Record<VehicleStatus, string> = {
      [VehicleStatus.Available]: 'success',
      [VehicleStatus.Rented]: 'warning',
      [VehicleStatus.InMaintenance]: 'tertiary',
      [VehicleStatus.OutOfService]: 'danger',
    };
    return colors[status] ?? 'medium';
  }
}
