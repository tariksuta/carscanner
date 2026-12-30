import { Component, OnInit, inject, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonBackButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonIcon,
  IonBadge,
  IonSpinner,
  IonList,
  IonItem,
  IonLabel,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  carSportOutline,
  speedometerOutline,
  colorPaletteOutline,
  documentTextOutline,
  calendarOutline,
  fingerPrintOutline,
} from 'ionicons/icons';
import { VehicleService } from '../../services/vehicle.service';
import { VehicleDetail, VEHICLE_STATUS_LABELS, VehicleStatus } from '../../models/vehicle.model';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';

@Component({
  selector: 'app-vehicle-detail',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/tabs/vehicles"></ion-back-button>
        </ion-buttons>
        <ion-title>
          @if (vehicle()) {
            {{ vehicle()!.brand }} {{ vehicle()!.model }}
          } @else {
            Detalji vozila
          }
        </ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      @if (isLoading()) {
        <div class="ion-text-center ion-padding" style="margin-top: 3rem;">
          <ion-spinner name="crescent"></ion-spinner>
          <p>Ucitavanje...</p>
        </div>
      } @else if (vehicle(); as v) {
        <!-- Image gallery -->
        @if (v.images.length > 0) {
          <swiper-container [slidesPerView]="1" pagination="true" class="vehicle-slider">
            @for (img of v.images; track img.id) {
              <swiper-slide>
                <img [src]="img.imageUrl" [alt]="v.brand + ' ' + v.model" class="vehicle-image" />
              </swiper-slide>
            }
          </swiper-container>
        } @else {
          <div class="no-image-placeholder">
            <ion-icon name="car-sport-outline"></ion-icon>
            <p>Nema slika</p>
          </div>
        }

        <div class="ion-padding">
          <div class="vehicle-header">
            <h1>{{ v.brand }} {{ v.model }}</h1>
            <ion-badge [color]="getStatusColor(v.status)">
              {{ getStatusLabel(v.status) }}
            </ion-badge>
          </div>

          <ion-card>
            <ion-card-header>
              <ion-card-title>Informacije o vozilu</ion-card-title>
            </ion-card-header>
            <ion-card-content>
              <ion-list lines="none">
                <ion-item>
                  <ion-icon name="document-text-outline" slot="start" color="primary"></ion-icon>
                  <ion-label>
                    <p>Registarska oznaka</p>
                    <h3>{{ v.licensePlate }}</h3>
                  </ion-label>
                </ion-item>
                <ion-item>
                  <ion-icon name="calendar-outline" slot="start" color="primary"></ion-icon>
                  <ion-label>
                    <p>Godiste</p>
                    <h3>{{ v.year }}</h3>
                  </ion-label>
                </ion-item>
                <ion-item>
                  <ion-icon name="color-palette-outline" slot="start" color="primary"></ion-icon>
                  <ion-label>
                    <p>Boja</p>
                    <h3>{{ v.color }}</h3>
                  </ion-label>
                </ion-item>
                <ion-item>
                  <ion-icon name="speedometer-outline" slot="start" color="primary"></ion-icon>
                  <ion-label>
                    <p>Kilometraza</p>
                    <h3>{{ v.currentMileage | number }} km</h3>
                  </ion-label>
                </ion-item>
                <ion-item>
                  <ion-icon name="finger-print-outline" slot="start" color="primary"></ion-icon>
                  <ion-label>
                    <p>VIN</p>
                    <h3>{{ v.vin }}</h3>
                  </ion-label>
                </ion-item>
              </ion-list>
            </ion-card-content>
          </ion-card>
        </div>
      } @else {
        <div class="ion-text-center ion-padding" style="margin-top: 3rem;">
          <ion-icon name="car-sport-outline" style="font-size: 64px; color: var(--ion-color-medium);"></ion-icon>
          <h2>Vozilo nije pronadjeno</h2>
        </div>
      }
    </ion-content>
  `,
  styles: [`
    .vehicle-slider {
      height: 250px;
    }

    .vehicle-image {
      width: 100%;
      height: 250px;
      object-fit: cover;
    }

    .no-image-placeholder {
      height: 200px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: var(--ion-color-light);
    }

    .no-image-placeholder ion-icon {
      font-size: 64px;
      color: var(--ion-color-medium);
    }

    .no-image-placeholder p {
      color: var(--ion-color-medium);
    }

    .vehicle-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 1rem;
    }

    .vehicle-header h1 {
      font-size: 1.5rem;
      font-weight: 700;
      margin: 0;
    }

    ion-card-title {
      font-size: 1rem;
    }

    ion-list ion-item ion-label p {
      font-size: 0.75rem;
      color: var(--ion-color-medium);
      text-transform: uppercase;
      margin-bottom: 2px;
    }

    ion-list ion-item ion-label h3 {
      font-weight: 600;
    }
  `],
  imports: [
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonBackButton,
    IonButtons,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonIcon,
    IonBadge,
    IonSpinner,
    IonList,
    IonItem,
    IonLabel,
    DecimalPipe,
  ],
})
export class VehicleDetailPage implements OnInit {
  private readonly vehicleService = inject(VehicleService);

  id = input.required<string>();
  vehicle = signal<VehicleDetail | null>(null);
  isLoading = signal(false);

  constructor() {
    addIcons({
      carSportOutline,
      speedometerOutline,
      colorPaletteOutline,
      documentTextOutline,
      calendarOutline,
      fingerPrintOutline,
    });
  }

  ngOnInit(): void {
    this.loadVehicle();
  }

  loadVehicle(): void {
    this.isLoading.set(true);
    this.vehicleService.getDetail(this.id()).subscribe({
      next: (vehicle) => {
        this.vehicle.set(vehicle);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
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
