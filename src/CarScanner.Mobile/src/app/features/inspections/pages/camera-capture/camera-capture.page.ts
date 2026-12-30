import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, IonIcon, IonSpinner, ToastController } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  closeOutline,
  flashOutline,
  gridOutline,
  syncOutline,
  checkmarkOutline,
} from 'ionicons/icons';
import { InspectionService } from '../../services/inspection.service';
import { CameraService } from '../../../../core/services/camera.service';
import { PhotoPosition } from '../../models/inspection.model';
import { CarTopDownComponent } from '../../../../shared/ui/car-top-down.component';
import { PhotoSide } from '../../../../shared/ui/photo-slot.component';

const SIDE_TO_POSITION: Record<PhotoSide, PhotoPosition> = {
  front: PhotoPosition.Front,
  back:  PhotoPosition.Back,
  left:  PhotoPosition.LeftSide,
  right: PhotoPosition.RightSide,
};

const SIDE_LABEL: Record<PhotoSide, string> = {
  front: 'Prednja strana',
  back:  'Zadnja strana',
  left:  'Lijeva strana',
  right: 'Desna strana',
};

const SIDE_STEP: Record<PhotoSide, number> = {
  front: 1, back: 2, left: 3, right: 4,
};

@Component({
  selector: 'app-camera-capture',
  imports: [IonContent, IonIcon, IonSpinner, CarTopDownComponent],
  template: `
    <ion-content [fullscreen]="true" class="cam-content">
      <div class="viewfinder">
        <div class="backdrop" aria-hidden="true"></div>
        <div class="ground-plane" aria-hidden="true"></div>
        <div class="car-ghost" aria-hidden="true"></div>
        <div class="scan-line" aria-hidden="true"></div>

        <div class="top-row">
          <button type="button" class="chip-btn" (click)="close()" aria-label="Zatvori kameru">
            <ion-icon name="close-outline" aria-hidden="true"></ion-icon>
          </button>
          <div class="step-pill">
            Korak {{ step() }} od 4 &middot; {{ label() }}
          </div>
          <button type="button" class="chip-btn" aria-label="Blic">
            <ion-icon name="flash-outline" aria-hidden="true"></ion-icon>
          </button>
        </div>

        <div class="guide">
          <div class="corner corner-tl"></div>
          <div class="corner corner-tr"></div>
          <div class="corner corner-bl"></div>
          <div class="corner corner-br"></div>
          <div class="car-wrap" [style.transform]="carRotate()">
            <app-car-top-down
              [size]="150"
              stroke="var(--accent)"
              [strokeWidth]="1.5"
              [highlights]="highlights()"
            />
          </div>
        </div>

        <div class="hint-pill">
          <span class="hint-dot"></span>
          Poravnaj vozilo sa obrisom
        </div>

        <div class="bottom">
          <div class="side-thumbs">
            @for (s of allSides; track s) {
              <div class="thumb" [class.current]="s === side()">
                <app-car-top-down
                  [size]="18"
                  [stroke]="s === side() ? 'var(--accent)' : 'var(--text-tertiary)'"
                  [strokeWidth]="1.5"
                  [highlights]="highlightsFor(s)"
                />
              </div>
            }
          </div>

          <div class="shutter-row">
            <button type="button" class="aux-btn" aria-label="Mreža">
              <ion-icon name="grid-outline" aria-hidden="true"></ion-icon>
            </button>

            <button
              type="button"
              class="shutter"
              [disabled]="isBusy()"
              (click)="capture()"
              aria-label="Uslikaj"
            >
              @if (isBusy()) {
                <ion-spinner name="crescent"></ion-spinner>
              } @else {
                <span class="shutter-inner"></span>
              }
            </button>

            <button type="button" class="aux-btn" aria-label="Okreni kameru">
              <ion-icon name="sync-outline" aria-hidden="true"></ion-icon>
            </button>
          </div>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    ion-content.cam-content { --background: #000; }

    .viewfinder {
      position: absolute; inset: 0;
      overflow: hidden;
      color: #fff;
    }
    .backdrop {
      position: absolute; inset: 0;
      background:
        radial-gradient(ellipse at center bottom, rgba(60, 70, 85, 0.7) 0%, rgba(15, 18, 25, 0.98) 60%),
        linear-gradient(180deg, #1a2233 0%, #0a0d14 100%);
    }
    .ground-plane {
      position: absolute; bottom: 0; left: 0; right: 0; height: 35%;
      background: linear-gradient(180deg, transparent 0%, rgba(0, 0, 0, 0.6) 100%);
    }
    .car-ghost {
      position: absolute;
      bottom: 28%; left: 50%;
      transform: translateX(-50%);
      width: 60%; height: 18%;
      background: radial-gradient(ellipse, rgba(80, 90, 110, 0.7) 10%, rgba(40, 50, 65, 0.4) 50%, transparent 80%);
      filter: blur(1px);
    }
    .scan-line {
      position: absolute; inset: 20% 10%;
      background: linear-gradient(180deg, transparent 0%, rgba(216, 255, 60, 0.15) 50%, transparent 100%);
      animation: scanLine 2.5s ease-in-out infinite;
      pointer-events: none;
    }

    .top-row {
      position: absolute;
      top: calc(16px + env(safe-area-inset-top));
      left: 0; right: 0;
      padding: 0 16px;
      display: flex; align-items: center; justify-content: space-between;
      z-index: 3;
    }
    .chip-btn {
      width: 40px; height: 40px;
      border-radius: 999px;
      border: none;
      background: rgba(0, 0, 0, 0.5);
      backdrop-filter: blur(10px);
      color: #fff;
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
    }
    .chip-btn ion-icon { font-size: 20px; }
    .step-pill {
      background: rgba(0, 0, 0, 0.5);
      backdrop-filter: blur(10px);
      padding: 8px 14px;
      border-radius: 999px;
      font-size: 12px; font-weight: 600;
    }

    .guide {
      position: absolute;
      top: 18%; bottom: 30%;
      left: 8%; right: 8%;
      z-index: 2;
      pointer-events: none;
    }
    .corner {
      position: absolute;
      width: 28px; height: 28px;
    }
    .corner::before, .corner::after {
      content: '';
      position: absolute;
      background: var(--accent);
      border-radius: 2px;
    }
    .corner::before { top: 0; left: 0; width: 20px; height: 3px; }
    .corner::after  { top: 0; left: 0; width: 3px; height: 20px; }
    .corner-tl { top: 0; left: 0; }
    .corner-tr { top: 0; right: 0; transform: rotate(90deg); }
    .corner-bl { bottom: 0; left: 0; transform: rotate(270deg); }
    .corner-br { bottom: 0; right: 0; transform: rotate(180deg); }

    .car-wrap {
      position: absolute; inset: 20px;
      display: flex; align-items: center; justify-content: center;
      opacity: 0.85;
      transition: transform 0.3s;
    }

    .hint-pill {
      position: absolute;
      top: 12%; left: 50%;
      transform: translateX(-50%);
      background: rgba(216, 255, 60, 0.15);
      border: 1px solid rgba(216, 255, 60, 0.4);
      backdrop-filter: blur(10px);
      padding: 8px 14px;
      border-radius: 999px;
      font-size: 12px; font-weight: 600;
      color: var(--accent);
      display: inline-flex; align-items: center; gap: 6px;
      z-index: 3;
    }
    .hint-dot {
      width: 6px; height: 6px;
      border-radius: 999px;
      background: var(--accent);
      box-shadow: 0 0 8px var(--accent);
    }

    .bottom {
      position: absolute;
      left: 0; right: 0;
      bottom: calc(16px + env(safe-area-inset-bottom));
      z-index: 3;
    }
    .side-thumbs {
      display: flex;
      justify-content: center;
      gap: 6px;
      margin-bottom: 20px;
    }
    .thumb {
      width: 44px; height: 58px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.15);
      display: flex; align-items: center; justify-content: center;
      opacity: 0.5;
    }
    .thumb.current {
      border: 2px solid var(--accent);
      opacity: 1;
    }

    .shutter-row {
      display: flex;
      align-items: center;
      justify-content: space-around;
      padding: 0 32px;
    }
    .aux-btn {
      width: 52px; height: 52px;
      border-radius: 999px;
      border: none;
      background: rgba(255, 255, 255, 0.12);
      backdrop-filter: blur(10px);
      color: #fff;
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
    }
    .aux-btn ion-icon { font-size: 22px; }

    .shutter {
      width: 76px; height: 76px;
      border-radius: 999px;
      border: 4px solid #fff;
      background: var(--accent);
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 10px 30px rgba(216, 255, 60, 0.4);
      padding: 0;
    }
    .shutter:disabled { opacity: 0.7; cursor: not-allowed; }
    .shutter-inner {
      width: 58px; height: 58px;
      border-radius: 999px;
      background: var(--accent);
      border: 2px solid var(--accent-ink);
    }
  `],
})
export class CameraCapturePage {
  private readonly inspectionService = inject(InspectionService);
  private readonly cameraService = inject(CameraService);
  private readonly toastCtrl = inject(ToastController);
  private readonly router = inject(Router);

  readonly allSides: PhotoSide[] = ['front', 'back', 'left', 'right'];

  readonly id = input.required<string>();
  readonly side = input.required<PhotoSide>();

  readonly isBusy = signal(false);

  readonly label = computed(() => SIDE_LABEL[this.side()]);
  readonly step = computed(() => SIDE_STEP[this.side()]);
  readonly highlights = computed(() => ({ [this.side()]: true }));
  readonly carRotate = computed(() => {
    switch (this.side()) {
      case 'left':  return 'rotate(90deg)';
      case 'right': return 'rotate(-90deg)';
      case 'back':  return 'rotate(180deg)';
      case 'front': return 'none';
    }
  });

  constructor() {
    addIcons({ closeOutline, flashOutline, gridOutline, syncOutline, checkmarkOutline });
  }

  async capture(): Promise<void> {
    if (this.isBusy()) return;

    let photoFile: File;
    try {
      const photo = await this.cameraService.takePhoto();
      photoFile = photo.file;
    } catch {
      return; // user cancelled
    }

    this.isBusy.set(true);
    const position = SIDE_TO_POSITION[this.side()];
    this.inspectionService.uploadPhoto(this.id(), position, photoFile).subscribe({
      next: () => {
        this.isBusy.set(false);
        void this.showToast('Fotografija uspješno uploadana.');
        this.router.navigate(['/tabs/inspections', this.id()]);
      },
      error: () => {
        this.isBusy.set(false);
        void this.showToast('Greška pri uploadu fotografije.', 'danger');
      },
    });
  }

  close(): void {
    this.router.navigate(['/tabs/inspections', this.id()]);
  }

  highlightsFor(s: PhotoSide): Record<string, boolean> {
    return { [s]: true };
  }

  private async showToast(message: string, color = 'success'): Promise<void> {
    const toast = await this.toastCtrl.create({
      message, duration: 2000, color, position: 'top',
    });
    await toast.present();
  }
}
