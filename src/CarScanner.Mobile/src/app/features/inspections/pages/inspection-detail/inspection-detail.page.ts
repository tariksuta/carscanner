import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import {
  IonContent,
  IonIcon,
  IonSpinner,
  AlertController,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  chevronBackOutline,
  ellipsisHorizontal,
  personOutline,
  speedometerOutline,
  checkmarkOutline,
  arrowUpOutline,
  arrowDownOutline,
} from 'ionicons/icons';
import { InspectionService } from '../../services/inspection.service';
import {
  InspectionStatus,
  InspectionType,
  PhotoPosition,
  VehicleInspection,
} from '../../models/inspection.model';
import {
  PhotoSide,
  PhotoSlotComponent,
  PhotoSlotStatus,
} from '../../../../shared/ui/photo-slot.component';
import { StatusBadgeComponent } from '../../../../shared/ui/status-badge.component';
import { VehicleCardComponent } from '../../../../shared/ui/vehicle-card.component';
import { inspectionStatusTone } from '../../../../shared/utils/status-tones';
import { VehicleService } from '../../../vehicles/services/vehicle.service';
import { Vehicle } from '../../../vehicles/models/vehicle.model';

interface SlotDef {
  position: PhotoPosition;
  label: string;
  side: PhotoSide;
}

const SLOT_DEFS: SlotDef[] = [
  { position: PhotoPosition.Front,     label: 'Prednja', side: 'front' },
  { position: PhotoPosition.Back,      label: 'Zadnja',  side: 'back' },
  { position: PhotoPosition.LeftSide,  label: 'Lijeva',  side: 'left' },
  { position: PhotoPosition.RightSide, label: 'Desna',   side: 'right' },
];

@Component({
  selector: 'app-inspection-detail',
  imports: [
    DatePipe,
    IonContent,
    IonIcon,
    IonSpinner,
    PhotoSlotComponent,
    StatusBadgeComponent,
    VehicleCardComponent,
  ],
  template: `
    <ion-content [fullscreen]="true" class="ins-detail-content">
      @if (isLoading() && !inspection()) {
        <div class="loading">
          <ion-spinner name="crescent"></ion-spinner>
        </div>
      } @else if (inspection(); as ins) {
        <div class="scroll">
          <header class="top-bar">
            <button type="button" class="icon-btn" (click)="back()" aria-label="Nazad">
              <ion-icon name="chevron-back-outline" aria-hidden="true"></ion-icon>
            </button>
            <div class="top-title">Inspekcija #{{ ins.id.slice(0, 8) }}</div>
            <button type="button" class="icon-btn" aria-label="Opcije">
              <ion-icon name="ellipsis-horizontal" aria-hidden="true"></ion-icon>
            </button>
          </header>

          <section class="vehicle-card-wrap">
            <div class="inspection-card">
              <div class="inspection-head">
                <span
                  class="type"
                  [class.type-pickup]="ins.inspectionType === InspectionType.Pickup"
                  [class.type-return]="ins.inspectionType === InspectionType.Return"
                >
                  <ion-icon
                    [name]="ins.inspectionType === InspectionType.Pickup ? 'arrow-up-outline' : 'arrow-down-outline'"
                    aria-hidden="true"
                  ></ion-icon>
                  {{ ins.inspectionType === InspectionType.Pickup ? 'Pickup inspekcija' : 'Return inspekcija' }}
                </span>
                <app-status-badge [tone]="toneFor(ins.status)" size="sm">
                  {{ statusLabelBs(ins.status) }}
                </app-status-badge>
              </div>
              <app-vehicle-card
                [vehicle]="vehicle()"
                variant="full"
                [loading]="isLoadingVehicle()"
              />
              <div class="inspection-meta">
                <span class="mono ins-rental">Rental #{{ ins.rentalId.slice(0, 8) }}</span>
                <span class="meta-sep">•</span>
                <span>
                  <ion-icon name="speedometer-outline"></ion-icon>
                  <span class="mono">{{ ins.createdOnUtc | date:'dd.MM.yyyy' }}</span>
                </span>
              </div>
            </div>
          </section>

          <section class="progress-row">
            <div class="pp-bars">
              @for (ix of [0,1,2,3]; track ix) {
                <span class="pp-bar" [class.on]="ix < photoCount()"></span>
              }
            </div>
            <span class="mono pp-count">{{ photoCount() }}/4</span>
          </section>

          @if (hasPickupReference()) {
            <section class="pickup-carousel-head">
              <div class="section-title">Pickup slike</div>
              <div class="section-sub">Za usporedbu</div>
            </section>
            <section class="pickup-carousel">
              @for (slot of slots; track slot.position) {
                @if (pickupThumbFor(slot); as pickupUrl) {
                  <div
                    class="pickup-thumb"
                    [style.background-image]="'url(' + pickupUrl + ')'"
                    [attr.aria-label]="slot.label + ' pickup slika'"
                  >
                    <span class="pickup-label on-thumb">{{ slot.label }}</span>
                  </div>
                } @else {
                  <div class="pickup-thumb empty">
                    <span class="pickup-label">{{ slot.label }}</span>
                    <span class="pickup-dash">—</span>
                  </div>
                }
              }
            </section>
          }

          <section class="section-head">
            <div class="section-title">
              @if (hasPickupReference()) { Fotografije povrata } @else { Fotografije vozila }
            </div>
            <div class="section-sub">4 strane obavezne</div>
          </section>

          <section class="photo-grid">
            @for (slot of slots; track slot.position) {
              <app-photo-slot
                [label]="slot.label"
                [side]="slot.side"
                [status]="statusFor(slot, ins)"
                [thumbUrl]="thumbFor(slot, ins)"
                (slotClick)="onSlotClick(slot, ins)"
              />
            }
          </section>

          @if (ins.notes) {
            <section class="notes-section">
              <div class="notes-card">
                <div class="notes-label">Napomena</div>
                <div class="notes-body">{{ ins.notes }}</div>
              </div>
            </section>
          }

          <div class="bottom-spacer"></div>
        </div>

        @if (ins.status !== InspectionStatus.Completed) {
          <div class="fixed-cta" slot="fixed">
            <button
              type="button"
              class="btn btn-primary"
              [disabled]="photoCount() < 4 || isCompleting()"
              (click)="completeInspection(ins)"
            >
              @if (isCompleting()) {
                <ion-spinner name="crescent"></ion-spinner>
              } @else if (photoCount() === 4) {
                <ion-icon name="checkmark-outline" aria-hidden="true"></ion-icon>
                Završi inspekciju
              } @else {
                {{ missingText() }}
              }
            </button>
          </div>
        }
      }
    </ion-content>
  `,
  styles: [`
    ion-content.ins-detail-content { --background: var(--bg-0); }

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

    .vehicle-card-wrap { padding: 12px 16px 8px; }
    .inspection-card {
      background: var(--bg-2);
      border-radius: var(--r-lg);
      padding: 16px;
      border: 1px solid var(--border-subtle);
    }
    .inspection-head {
      display: flex; align-items: center; justify-content: space-between;
      margin-bottom: 12px;
    }
    .inspection-card app-vehicle-card { display: block; }
    .type {
      display: inline-flex; align-items: center; gap: 6px;
      font-size: 11px; font-weight: 700;
      letter-spacing: 0.1em; text-transform: uppercase;
    }
    .type ion-icon { font-size: 12px; }
    .type-pickup { color: var(--accent); }
    .type-return { color: var(--status-info); }

    .inspection-meta {
      display: flex; align-items: center; gap: 10px;
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid var(--border-subtle);
      font-size: 12px; color: var(--text-secondary);
      flex-wrap: wrap;
    }
    .inspection-meta ion-icon { font-size: 14px; vertical-align: -2px; margin-right: 4px; }
    .meta-sep { color: var(--text-quaternary); }
    .ins-rental {
      padding: 2px 6px; border-radius: 4px;
      background: var(--bg-3); color: var(--text-primary);
      font-size: 11px;
    }

    .progress-row {
      padding: 8px 16px 4px;
      display: flex; align-items: center; gap: 12px;
    }
    .pp-bars { display: flex; gap: 4px; flex: 1; }
    .pp-bar {
      flex: 1; height: 6px; border-radius: 3px;
      background: var(--bg-3);
    }
    .pp-bar.on {
      background: var(--accent);
      box-shadow: 0 0 8px rgba(216, 255, 60, 0.4);
    }
    .pp-count { font-size: 13px; font-weight: 700; color: var(--text-primary); }

    .section-head {
      padding: 16px 16px 8px;
      display: flex; align-items: center; justify-content: space-between;
    }
    .section-title {
      font-size: 13px; font-weight: 600;
      letter-spacing: -0.01em;
      color: var(--text-primary);
    }
    .section-sub { font-size: 11px; color: var(--text-tertiary); }

    .photo-grid {
      padding: 0 16px 16px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }

    .pickup-carousel-head {
      padding: 8px 16px 6px;
      display: flex; align-items: center; justify-content: space-between;
    }

    .pickup-carousel {
      display: flex;
      gap: 8px;
      padding: 0 16px 8px;
      overflow-x: auto;
      scroll-snap-type: x mandatory;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: none;
    }
    .pickup-carousel::-webkit-scrollbar { display: none; }

    .pickup-thumb {
      position: relative;
      flex: 0 0 110px;
      aspect-ratio: 3 / 4;
      border-radius: var(--r-md);
      background-size: cover;
      background-position: center;
      background-color: var(--bg-2);
      border: 1px solid var(--border);
      overflow: hidden;
      scroll-snap-align: start;
    }
    .pickup-thumb.empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      color: var(--text-quaternary);
      border-style: dashed;
    }
    .pickup-dash { font-size: 18px; }

    .pickup-label {
      position: absolute;
      top: 6px; left: 6px;
      font-size: 10px;
      font-weight: 700;
      color: var(--text-secondary);
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .pickup-label.on-thumb {
      color: #fff;
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);
    }
    .pickup-thumb.empty .pickup-label {
      position: static;
    }

    .notes-section { padding: 0 16px 16px; }
    .notes-card {
      background: var(--bg-2);
      border-radius: var(--r-md);
      padding: 14px;
      border: 1px solid var(--border-subtle);
    }
    .notes-label {
      font-size: 11px; font-weight: 600;
      color: var(--text-tertiary);
      letter-spacing: 0.06em; text-transform: uppercase;
      margin-bottom: 6px;
    }
    .notes-body {
      font-size: 13px; color: var(--text-secondary);
      line-height: 1.5;
    }

    .bottom-spacer { height: 20px; }

    .fixed-cta {
      position: absolute;
      left: 0; right: 0; bottom: 0;
      padding: 12px 16px calc(28px + env(safe-area-inset-bottom));
      background: linear-gradient(180deg, rgba(10, 11, 13, 0) 0%, rgba(10, 11, 13, 0.95) 30%, var(--bg-0) 100%);
    }
    .btn {
      width: 100%; height: 54px;
      border-radius: var(--r-pill);
      border: none;
      font-family: var(--font-text);
      font-size: 15px; font-weight: 700;
      letter-spacing: -0.01em;
      display: flex; align-items: center; justify-content: center;
      gap: 8px;
      cursor: pointer;
    }
    .btn ion-icon { font-size: 20px; --ionicon-stroke-width: 48px; }
    .btn:disabled {
      background: var(--bg-3);
      color: var(--text-tertiary);
      cursor: not-allowed;
    }
    .btn-primary:not(:disabled) {
      background: var(--accent);
      color: var(--accent-ink);
    }
  `],
})
export class InspectionDetailPage implements OnInit {
  private readonly inspectionService = inject(InspectionService);
  private readonly vehicleService = inject(VehicleService);
  private readonly alertCtrl = inject(AlertController);
  private readonly toastCtrl = inject(ToastController);
  private readonly router = inject(Router);

  readonly InspectionStatus = InspectionStatus;
  readonly InspectionType = InspectionType;
  readonly slots = SLOT_DEFS;

  readonly id = input.required<string>();
  readonly inspection = signal<VehicleInspection | null>(null);
  readonly vehicle = signal<Vehicle | null>(null);
  readonly pickupInspection = signal<VehicleInspection | null>(null);
  readonly isLoading = signal(false);
  readonly isLoadingVehicle = signal(false);
  readonly isCompleting = signal(false);

  readonly photoCount = computed(() => this.inspection()?.photos?.length ?? 0);
  readonly isReturn = computed(() => this.inspection()?.inspectionType === InspectionType.Return);
  readonly hasPickupReference = computed(() => {
    const p = this.pickupInspection();
    return this.isReturn() && !!p && (p.photos?.length ?? 0) > 0;
  });
  readonly missingText = computed(() => {
    const missing = 4 - this.photoCount();
    if (missing <= 0) return '';
    return missing === 1 ? 'Još 1 fotografija' : `Još ${missing} fotografije`;
  });

  constructor() {
    addIcons({
      chevronBackOutline,
      ellipsisHorizontal,
      personOutline,
      speedometerOutline,
      checkmarkOutline,
      arrowUpOutline,
      arrowDownOutline,
    });
  }

  ngOnInit(): void {
    this.loadInspection();
  }

  ionViewWillEnter(): void {
    this.loadInspection();
  }

  loadInspection(): void {
    this.isLoading.set(true);
    this.inspectionService.getById(this.id()).subscribe({
      next: (ins) => {
        this.inspection.set(ins);
        this.isLoading.set(false);
        this.loadVehicle(ins.vehicleId);
        if (ins.inspectionType === InspectionType.Return) {
          this.loadPickupReference(ins.rentalId);
        } else {
          this.pickupInspection.set(null);
        }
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

  private loadPickupReference(rentalId: string): void {
    this.inspectionService.getByRental(rentalId, InspectionType.Pickup).subscribe({
      next: (pickup) => this.pickupInspection.set(pickup),
      error: () => this.pickupInspection.set(null),
    });
  }

  back(): void {
    this.router.navigate(['/tabs/inspections']);
  }

  statusFor(slot: SlotDef, ins: VehicleInspection): PhotoSlotStatus {
    const has = ins.photos?.some((p) => p.position === slot.position);
    return has ? 'captured' : 'empty';
  }

  thumbFor(slot: SlotDef, ins: VehicleInspection): string | null {
    return ins.photos?.find((p) => p.position === slot.position)?.photoUrl ?? null;
  }

  pickupThumbFor(slot: SlotDef): string | null {
    const pickup = this.pickupInspection();
    return pickup?.photos?.find((p) => p.position === slot.position)?.photoUrl ?? null;
  }

  onSlotClick(slot: SlotDef, ins: VehicleInspection): void {
    if (ins.status === InspectionStatus.Completed) return;
    if (ins.photos?.some((p) => p.position === slot.position)) return;
    this.router.navigate(['/tabs/inspections', this.id(), 'camera', slot.side]);
  }

  async completeInspection(ins: VehicleInspection): Promise<void> {
    if ((ins.photos?.length ?? 0) < 4) return;

    const alert = await this.alertCtrl.create({
      header: 'Završi inspekciju',
      message: 'Unesi trenutnu kilometražu vozila:',
      inputs: [{ name: 'mileage', type: 'number', placeholder: 'Kilometraža (km)', min: 0 }],
      buttons: [
        { text: 'Otkaži', role: 'cancel' },
        {
          text: 'Završi',
          handler: (data) => {
            const mileage = parseInt(data.mileage, 10);
            if (!mileage || mileage <= 0) {
              void this.showToast('Unesi validnu kilometražu.', 'warning');
              return false;
            }
            this.isCompleting.set(true);
            this.inspectionService.complete(this.id(), { currentMileage: mileage }).subscribe({
              next: () => {
                this.isCompleting.set(false);
                void this.showToast('Inspekcija uspješno završena.');
                this.loadInspection();
              },
              error: () => {
                this.isCompleting.set(false);
                void this.showToast('Greška pri završavanju inspekcije.', 'danger');
              },
            });
            return true;
          },
        },
      ],
    });
    await alert.present();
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

  private async showToast(message: string, color = 'success'): Promise<void> {
    const toast = await this.toastCtrl.create({
      message, duration: 2000, color, position: 'bottom',
    });
    await toast.present();
  }
}
