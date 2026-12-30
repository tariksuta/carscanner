import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { carSportOutline } from 'ionicons/icons';
import { Vehicle } from '../../features/vehicles/models/vehicle.model';
import { StatusBadgeComponent } from './status-badge.component';
import { vehicleStatusLabelBs, vehicleStatusTone } from '../utils/status-tones';

export type VehicleCardVariant = 'compact' | 'full';

@Component({
  selector: 'app-vehicle-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, IonIcon, StatusBadgeComponent],
  template: `
    <div class="vcard" [attr.data-variant]="variant()">
      <div class="thumb" [class.full]="variant() === 'full'">
        @if (vehicle()?.primaryImageUrl) {
          <img [src]="vehicle()!.primaryImageUrl!" [alt]="title()" />
        } @else {
          <div class="thumb-fallback">
            <ion-icon name="car-sport-outline" aria-hidden="true"></ion-icon>
          </div>
        }
      </div>

      <div class="body">
        @if (loading() && !vehicle()) {
          <div class="skeleton line w-60"></div>
          <div class="skeleton line w-40"></div>
        } @else if (!vehicle()) {
          <div class="title muted">Vozilo nedostupno</div>
        } @else {
          <div class="title">{{ title() }}</div>
          <div class="sub">
            <span class="plate">{{ vehicle()!.licensePlate }}</span>
            @if (variant() === 'full') {
              <span class="sep">•</span>
              <span class="vin">VIN: {{ vehicle()!.vin }}</span>
            }
          </div>
          @if (variant() === 'full') {
            <div class="badge-row">
              <app-status-badge [tone]="tone()" size="sm">{{ statusLabel() }}</app-status-badge>
              @if (vehicle()!.color) {
                <span class="meta">{{ vehicle()!.color }}</span>
              }
              <span class="meta">{{ vehicle()!.currentMileage | number }} km</span>
            </div>
          }
        }
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .vcard {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
    }
    .vcard[data-variant="full"] {
      padding: 12px;
      background: var(--bg-2);
      border: 1px solid var(--border);
      border-radius: var(--r-md);
      align-items: flex-start;
    }

    .thumb {
      flex: 0 0 auto;
      width: 56px;
      height: 56px;
      border-radius: var(--r-sm, 8px);
      overflow: hidden;
      background: var(--bg-3, var(--bg-2));
      border: 1px solid var(--border);
    }
    .thumb.full { width: 80px; height: 80px; }
    .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .thumb-fallback {
      width: 100%; height: 100%;
      display: flex; align-items: center; justify-content: center;
      color: var(--text-tertiary);
    }
    .thumb-fallback ion-icon { font-size: 28px; }

    .body {
      flex: 1 1 auto;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .title {
      font-weight: 600;
      font-size: 14px;
      color: var(--text-primary);
      line-height: 1.2;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .title.muted { color: var(--text-tertiary); font-style: italic; }

    .sub {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      color: var(--text-secondary);
      flex-wrap: wrap;
    }
    .plate {
      font-family: var(--font-mono, monospace);
      font-weight: 600;
      letter-spacing: 0.02em;
      color: var(--text-primary);
    }
    .sep { color: var(--text-tertiary); }
    .vin {
      font-family: var(--font-mono, monospace);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
    }

    .badge-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 2px;
      flex-wrap: wrap;
    }
    .meta {
      font-size: 11px;
      color: var(--text-secondary);
    }

    .skeleton {
      height: 12px;
      border-radius: 4px;
      background: linear-gradient(90deg, var(--bg-2) 0%, var(--bg-3, var(--border)) 50%, var(--bg-2) 100%);
      background-size: 200% 100%;
      animation: shimmer 1.2s ease-in-out infinite;
    }
    .skeleton.line { margin: 2px 0; }
    .skeleton.w-60 { width: 60%; }
    .skeleton.w-40 { width: 40%; }

    @keyframes shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }
  `],
})
export class VehicleCardComponent {
  readonly vehicle = input<Vehicle | null | undefined>(null);
  readonly variant = input<VehicleCardVariant>('compact');
  readonly loading = input<boolean>(false);

  readonly title = computed(() => {
    const v = this.vehicle();
    if (!v) return '';
    return `${v.brand} ${v.model} · ${v.year}`;
  });

  readonly tone = computed(() => {
    const v = this.vehicle();
    return v ? vehicleStatusTone(v.status) : 'neutral';
  });

  readonly statusLabel = computed(() => {
    const v = this.vehicle();
    return v ? vehicleStatusLabelBs(v.status) : '';
  });

  constructor() {
    addIcons({ carSportOutline });
  }
}
