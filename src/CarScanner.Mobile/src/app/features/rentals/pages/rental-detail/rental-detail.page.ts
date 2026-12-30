import { Component, OnInit, inject, input, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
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
  IonButton,
  AlertController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  carOutline,
  calendarOutline,
  personOutline,
  speedometerOutline,
  playOutline,
  checkmarkOutline,
  closeOutline,
  arrowForwardOutline,
  cameraOutline,
} from 'ionicons/icons';
import { RentalService } from '../../services/rental.service';
import { Rental, RentalStatus, RENTAL_STATUS_LABELS } from '../../models/rental.model';
import { InspectionService } from '../../../inspections/services/inspection.service';
import { InspectionType } from '../../../inspections/models/inspection.model';
import { AuthStore } from '../../../../core/auth/store/auth.store';
import { VehicleService } from '../../../vehicles/services/vehicle.service';
import { Vehicle } from '../../../vehicles/models/vehicle.model';
import { VehicleCardComponent } from '../../../../shared/ui';

@Component({
  selector: 'app-rental-detail',
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/tabs/rentals"></ion-back-button>
        </ion-buttons>
        <ion-title>Detalji rentala</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      @if (isLoading()) {
        <div class="ion-text-center ion-padding" style="margin-top: 3rem;">
          <ion-spinner name="crescent"></ion-spinner>
        </div>
      } @else if (rental(); as r) {
        <div class="ion-padding">
          <app-vehicle-card
            [vehicle]="vehicle()"
            variant="full"
            [loading]="isLoadingVehicle()"
          />

          <div class="rental-header">
            <h1>Rental #{{ r.id.slice(0, 8) }}</h1>
            <ion-badge [color]="getStatusColor(r.status)">
              {{ getStatusLabel(r.status) }}
            </ion-badge>
          </div>

          <ion-card>
            <ion-card-header>
              <ion-card-title>Detalji</ion-card-title>
            </ion-card-header>
            <ion-card-content>
              <ion-list lines="none">
                <ion-item>
                  <ion-icon name="calendar-outline" slot="start" color="primary"></ion-icon>
                  <ion-label>
                    <p>Ocekivani povrat</p>
                    <h3>{{ r.expectedReturnDate | date:'dd.MM.yyyy' }}</h3>
                  </ion-label>
                </ion-item>
                @if (r.pickupDate) {
                  <ion-item>
                    <ion-icon name="play-outline" slot="start" color="success"></ion-icon>
                    <ion-label>
                      <p>Datum preuzimanja</p>
                      <h3>{{ r.pickupDate | date:'dd.MM.yyyy' }}</h3>
                    </ion-label>
                  </ion-item>
                }
                @if (r.actualReturnDate) {
                  <ion-item>
                    <ion-icon name="checkmark-outline" slot="start" color="primary"></ion-icon>
                    <ion-label>
                      <p>Datum povrata</p>
                      <h3>{{ r.actualReturnDate | date:'dd.MM.yyyy' }}</h3>
                    </ion-label>
                  </ion-item>
                }
                @if (r.pickupMileage) {
                  <ion-item>
                    <ion-icon name="speedometer-outline" slot="start" color="tertiary"></ion-icon>
                    <ion-label>
                      <p>Kilometraza pri preuzimanju</p>
                      <h3>{{ r.pickupMileage | number }} km</h3>
                    </ion-label>
                  </ion-item>
                }
                @if (r.returnMileage) {
                  <ion-item>
                    <ion-icon name="speedometer-outline" slot="start" color="warning"></ion-icon>
                    <ion-label>
                      <p>Kilometraza pri povratu</p>
                      <h3>{{ r.returnMileage | number }} km</h3>
                    </ion-label>
                  </ion-item>
                }
                @if (r.notes) {
                  <ion-item>
                    <ion-label>
                      <p>Napomene</p>
                      <h3>{{ r.notes }}</h3>
                    </ion-label>
                  </ion-item>
                }
              </ion-list>
            </ion-card-content>
          </ion-card>

          <!-- Inspection-based actions -->
          @if (r.status !== RentalStatus.Completed && r.status !== RentalStatus.Cancelled) {
            <ion-card>
              <ion-card-header>
                <ion-card-title>Akcije</ion-card-title>
              </ion-card-header>
              <ion-card-content>
                @if (r.status === RentalStatus.Pending || r.status === RentalStatus.PickupInProgress) {
                  <ion-button
                    expand="block"
                    [color]="r.status === RentalStatus.Pending ? 'warning' : 'success'"
                    (click)="openInspection(r, InspectionType.Pickup)"
                    [disabled]="isChangingStatus()"
                  >
                    @if (isChangingStatus()) {
                      <ion-spinner name="crescent"></ion-spinner>
                    } @else {
                      <ion-icon name="camera-outline" slot="start"></ion-icon>
                      {{ r.status === RentalStatus.Pending ? 'Zapocni preuzimanje' : 'Nastavi inspekciju preuzimanja' }}
                    }
                  </ion-button>
                }

                @if (r.status === RentalStatus.Active || r.status === RentalStatus.ReturnInProgress) {
                  <ion-button
                    expand="block"
                    [color]="r.status === RentalStatus.Active ? 'tertiary' : 'primary'"
                    (click)="openInspection(r, InspectionType.Return)"
                    [disabled]="isChangingStatus()"
                  >
                    @if (isChangingStatus()) {
                      <ion-spinner name="crescent"></ion-spinner>
                    } @else {
                      <ion-icon name="camera-outline" slot="start"></ion-icon>
                      {{ r.status === RentalStatus.Active ? 'Zapocni povrat' : 'Nastavi inspekciju povrata' }}
                    }
                  </ion-button>
                }

                @if (r.status === RentalStatus.Pending || r.status === RentalStatus.PickupInProgress) {
                  <ion-button
                    expand="block"
                    color="danger"
                    fill="outline"
                    class="ion-margin-top"
                    (click)="cancelRental(r)"
                    [disabled]="isChangingStatus()"
                  >
                    <ion-icon name="close-outline" slot="start"></ion-icon>
                    Otkazi rental
                  </ion-button>
                }
              </ion-card-content>
            </ion-card>
          }
        </div>
      }
    </ion-content>
  `,
  styles: [`
    app-vehicle-card {
      display: block;
      margin-bottom: 1rem;
    }

    .rental-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 1rem;
    }

    .rental-header h1 {
      font-size: 1.25rem;
      font-weight: 700;
      margin: 0;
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
    DatePipe,
    DecimalPipe,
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
    IonButton,
    VehicleCardComponent,
  ],
})
export class RentalDetailPage implements OnInit {
  private readonly rentalService = inject(RentalService);
  private readonly inspectionService = inject(InspectionService);
  private readonly vehicleService = inject(VehicleService);
  private readonly alertController = inject(AlertController);
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);

  readonly RentalStatus = RentalStatus;
  readonly InspectionType = InspectionType;

  id = input.required<string>();
  rental = signal<Rental | null>(null);
  vehicle = signal<Vehicle | null>(null);
  isLoading = signal(false);
  isLoadingVehicle = signal(false);
  isChangingStatus = signal(false);

  constructor() {
    addIcons({
      carOutline,
      calendarOutline,
      personOutline,
      speedometerOutline,
      playOutline,
      checkmarkOutline,
      closeOutline,
      arrowForwardOutline,
      cameraOutline,
    });
  }

  ngOnInit(): void {
    this.loadRental();
  }

  loadRental(): void {
    this.isLoading.set(true);
    this.rentalService.getById(this.id()).subscribe({
      next: (rental) => {
        this.rental.set(rental);
        this.isLoading.set(false);
        this.loadVehicle(rental.vehicleId);
      },
      error: () => this.isLoading.set(false),
    });
  }

  private loadVehicle(vehicleId: string): void {
    if (!vehicleId) return;
    this.isLoadingVehicle.set(true);
    this.vehicleService.getById(vehicleId).subscribe({
      next: (v) => {
        this.vehicle.set(v);
        this.isLoadingVehicle.set(false);
      },
      error: () => this.isLoadingVehicle.set(false),
    });
  }

  async openInspection(rental: Rental, type: InspectionType): Promise<void> {
    const employeeId = this.authStore.user()?.employeeId;
    if (!employeeId) {
      const alert = await this.alertController.create({
        header: 'Nemoguće pokrenuti inspekciju',
        message: 'Vaš korisnički nalog nije povezan sa zaposlenikom. Kontaktirajte administratora.',
        buttons: ['OK'],
      });
      await alert.present();
      return;
    }

    this.isChangingStatus.set(true);
    this.inspectionService.ensure({
      rentalId: rental.id,
      employeeId,
      inspectionType: type,
    }).subscribe({
      next: (inspection) => {
        this.isChangingStatus.set(false);
        this.router.navigate(['/tabs/inspections', inspection.id]);
      },
      error: () => this.isChangingStatus.set(false),
    });
  }

  async cancelRental(rental: Rental): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Otkazi rental',
      message: 'Da li ste sigurni da zelite da otkazete ovaj rental?',
      buttons: [
        { text: 'Ne', role: 'cancel' },
        {
          text: 'Da, otkazi',
          cssClass: 'danger',
          handler: () => {
            this.isChangingStatus.set(true);
            this.rentalService.changeStatus(rental.id, RentalStatus.Cancelled).subscribe({
              next: () => {
                this.isChangingStatus.set(false);
                this.loadRental();
              },
              error: () => this.isChangingStatus.set(false),
            });
          },
        },
      ],
    });
    await alert.present();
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
