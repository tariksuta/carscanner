import { ChangeDetectionStrategy, Component, EventEmitter, Output, computed, input } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { cameraOutline, checkmarkOutline, closeOutline } from 'ionicons/icons';
import { CarHighlights, CarTopDownComponent } from './car-top-down.component';

export type PhotoSlotStatus = 'empty' | 'captured' | 'uploading' | 'failed';
export type PhotoSide = 'front' | 'back' | 'left' | 'right';

@Component({
  selector: 'app-photo-slot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon, CarTopDownComponent],
  template: `
    <div
      class="slot"
      [class.has-thumb]="!!thumbUrl()"
      [class.empty]="status() === 'empty'"
      (click)="onClick()"
    >
      @if (thumbUrl()) {
        <div class="thumb" [style.background-image]="'url(' + thumbUrl() + ')'"></div>
      } @else {
        <div class="placeholder">
          <app-car-top-down [size]="54" stroke="currentColor" [highlights]="highlights()" />
        </div>
      }

      <div class="top-row">
        <span class="label" [class.on-thumb]="!!thumbUrl()">{{ label() }}</span>
        @switch (status()) {
          @case ('captured') {
            <span class="chip chip-check">
              <ion-icon name="checkmark-outline" aria-hidden="true"></ion-icon>
            </span>
          }
          @case ('uploading') {
            <span class="chip chip-spinner"><span class="spinner"></span></span>
          }
          @case ('failed') {
            <span class="chip chip-fail">
              <ion-icon name="close-outline" aria-hidden="true"></ion-icon>
            </span>
          }
        }
      </div>

      @if (!thumbUrl() && status() === 'empty') {
        <div class="cta">
          <ion-icon name="camera-outline" aria-hidden="true"></ion-icon>
          Uslikaj
        </div>
      }
    </div>
  `,
  styles: [`
    :host { display: block; }

    .slot {
      position: relative;
      aspect-ratio: 3 / 4;
      border-radius: var(--r-md);
      overflow: hidden;
      cursor: pointer;
      background: var(--bg-2);
      border: 1px solid var(--border);
    }
    .slot.empty { border: 1px dashed var(--border-strong); }

    .thumb {
      position: absolute; inset: 0;
      background-size: cover;
      background-position: center;
    }

    .placeholder {
      position: absolute; inset: 0;
      display: flex; align-items: center; justify-content: center;
      color: var(--text-tertiary);
      opacity: 0.35;
    }

    .top-row {
      position: absolute; top: 8px; left: 8px; right: 8px;
      display: flex; align-items: center; justify-content: space-between;
      pointer-events: none;
    }

    .label {
      font-size: 11px;
      font-weight: 600;
      color: var(--text-secondary);
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .label.on-thumb {
      color: #fff;
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.6);
    }

    .chip {
      width: 22px; height: 22px; border-radius: 999px;
      display: flex; align-items: center; justify-content: center;
    }
    .chip ion-icon { font-size: 14px; }
    .chip-check { background: var(--accent); color: var(--accent-ink); }
    .chip-check ion-icon { --ionicon-stroke-width: 64px; }
    .chip-fail { background: var(--status-danger); color: #fff; }
    .chip-spinner { background: rgba(0, 0, 0, 0.6); }

    .spinner {
      width: 10px; height: 10px; border-radius: 999px;
      border: 2px solid var(--accent);
      border-top-color: transparent;
      animation: spin 1s linear infinite;
    }

    .cta {
      position: absolute; bottom: 8px; left: 8px; right: 8px;
      display: flex; align-items: center; justify-content: center;
      gap: 6px;
      padding: 6px 10px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.08);
      color: var(--text-primary);
      font-size: 12px; font-weight: 600;
      pointer-events: none;
    }
    .cta ion-icon { font-size: 14px; }
  `],
})
export class PhotoSlotComponent {
  readonly label = input.required<string>();
  readonly status = input<PhotoSlotStatus>('empty');
  readonly thumbUrl = input<string | null>(null);
  readonly side = input<PhotoSide | null>(null);

  @Output() readonly slotClick = new EventEmitter<void>();

  readonly highlights = computed<CarHighlights>(() => {
    const s = this.side();
    return s ? { [s]: true } : {};
  });

  constructor() {
    addIcons({ cameraOutline, checkmarkOutline, closeOutline });
  }

  onClick(): void {
    this.slotClick.emit();
  }
}
