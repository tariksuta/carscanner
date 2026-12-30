import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, startWith } from 'rxjs/operators';
import { IonRouterOutlet, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  homeOutline,
  clipboardOutline,
  shieldOutline,
  personOutline,
  camera,
} from 'ionicons/icons';
import { ScanLauncherService } from './scan-launcher.service';

type TabKey = 'dashboard' | 'inspections' | 'damage-reports' | 'profile';

@Component({
  selector: 'app-tabs',
  imports: [IonRouterOutlet, IonIcon],
  template: `
    <ion-router-outlet></ion-router-outlet>

    <nav class="floating-tabs" role="tablist" aria-label="Glavna navigacija">
      <button
        class="tab"
        type="button"
        role="tab"
        [attr.aria-selected]="activeTab() === 'dashboard'"
        [class.active]="activeTab() === 'dashboard'"
        (click)="go('dashboard')"
      >
        <ion-icon name="home-outline" aria-hidden="true"></ion-icon>
        <span>Početna</span>
      </button>

      <button
        class="tab"
        type="button"
        role="tab"
        [attr.aria-selected]="activeTab() === 'inspections'"
        [class.active]="activeTab() === 'inspections'"
        (click)="go('inspections')"
      >
        <ion-icon name="clipboard-outline" aria-hidden="true"></ion-icon>
        <span>Inspekcije</span>
      </button>

      <button
        class="scan-btn"
        type="button"
        aria-label="Skeniraj"
        (click)="onScan()"
      >
        <ion-icon name="camera" aria-hidden="true"></ion-icon>
      </button>

      <button
        class="tab"
        type="button"
        role="tab"
        [attr.aria-selected]="activeTab() === 'damage-reports'"
        [class.active]="activeTab() === 'damage-reports'"
        (click)="go('damage-reports')"
      >
        <ion-icon name="shield-outline" aria-hidden="true"></ion-icon>
        <span>Izvještaji</span>
      </button>

      <button
        class="tab"
        type="button"
        role="tab"
        [attr.aria-selected]="activeTab() === 'profile'"
        [class.active]="activeTab() === 'profile'"
        (click)="go('profile')"
      >
        <ion-icon name="person-outline" aria-hidden="true"></ion-icon>
        <span>Profil</span>
      </button>
    </nav>
  `,
  styles: [`
    :host { display: block; position: relative; height: 100%; }

    ion-router-outlet {
      position: absolute;
      inset: 0;
    }

    .floating-tabs {
      position: absolute;
      left: 8px;
      right: 8px;
      bottom: calc(8px + env(safe-area-inset-bottom));
      z-index: 40;
      height: 60px;
      padding: 0 4px;
      display: flex;
      align-items: center;
      justify-content: space-around;
      background: rgba(24, 27, 32, 0.85);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid var(--border);
      border-radius: 999px;
      box-shadow: var(--shadow-md);
    }

    .tab {
      flex: 1;
      height: 100%;
      background: transparent;
      border: none;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      cursor: pointer;
      color: var(--text-tertiary);
      font-family: var(--font-text);
      padding: 0;
    }

    .tab ion-icon { font-size: 20px; }
    .tab span {
      font-size: 10px;
      font-weight: 500;
      letter-spacing: -0.01em;
    }

    .tab.active { color: var(--text-primary); }
    .tab.active ion-icon { --ionicon-stroke-width: 40px; }
    .tab.active span { font-weight: 600; }

    .scan-btn {
      width: 48px;
      height: 48px;
      flex-shrink: 0;
      border-radius: 999px;
      border: none;
      background: var(--accent);
      color: var(--accent-ink);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      box-shadow: 0 8px 20px rgba(216, 255, 60, 0.3);
    }

    .scan-btn ion-icon { font-size: 22px; }
  `],
})
export class TabsPage {
  private readonly router = inject(Router);
  private readonly scanLauncher = inject(ScanLauncherService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly url = signal<string>(this.router.url);

  readonly activeTab = computed<TabKey | null>(() => {
    const segments = this.url().split('/').filter(Boolean);
    const tabIx = segments.indexOf('tabs');
    const key = tabIx >= 0 ? segments[tabIx + 1] : undefined;
    if (key === 'dashboard' || key === 'inspections' || key === 'damage-reports' || key === 'profile') {
      return key;
    }
    return null;
  });

  constructor() {
    addIcons({ homeOutline, clipboardOutline, shieldOutline, personOutline, camera });

    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        startWith(null),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.url.set(this.router.url));
  }

  go(tab: TabKey): void {
    this.router.navigate(['/tabs', tab]);
  }

  onScan(): void {
    void this.scanLauncher.launch();
  }
}
