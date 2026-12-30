import { Component, computed, inject } from '@angular/core';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  mailOutline,
  shieldOutline,
  logOutOutline,
  personOutline,
  chevronForwardOutline,
  notificationsOutline,
  moonOutline,
  helpCircleOutline,
} from 'ionicons/icons';
import { AuthStore } from '../../../core/auth/store/auth.store';

@Component({
  selector: 'app-profile',
  imports: [IonContent, IonIcon],
  template: `
    <ion-content [fullscreen]="true" class="profile-content">
      <div class="scroll">
        <header class="head">
          <h1 class="page-title">Profil</h1>
        </header>

        <section class="identity">
          <div class="avatar">{{ initials() }}</div>
          <div class="identity-main">
            <div class="name">{{ fullName() }}</div>
            <div class="role">{{ role() }}</div>
          </div>
        </section>

        <section class="rows">
          <div class="row">
            <span class="row-icon"><ion-icon name="mail-outline"></ion-icon></span>
            <div class="row-body">
              <div class="row-label">Email</div>
              <div class="row-value">{{ email() }}</div>
            </div>
          </div>

          <div class="row">
            <span class="row-icon"><ion-icon name="shield-outline"></ion-icon></span>
            <div class="row-body">
              <div class="row-label">Uloga</div>
              <div class="row-value">{{ role() }}</div>
            </div>
          </div>
        </section>

        <div class="rows-head">Postavke</div>
        <section class="rows">
          <button type="button" class="row row-action">
            <span class="row-icon"><ion-icon name="notifications-outline"></ion-icon></span>
            <div class="row-body">
              <div class="row-label">Obavijesti</div>
              <div class="row-value muted">Upravljaj push notifikacijama</div>
            </div>
            <ion-icon class="row-chev" name="chevron-forward-outline" aria-hidden="true"></ion-icon>
          </button>

          <button type="button" class="row row-action">
            <span class="row-icon"><ion-icon name="moon-outline"></ion-icon></span>
            <div class="row-body">
              <div class="row-label">Tema</div>
              <div class="row-value muted">Tamna</div>
            </div>
            <ion-icon class="row-chev" name="chevron-forward-outline" aria-hidden="true"></ion-icon>
          </button>

          <button type="button" class="row row-action">
            <span class="row-icon"><ion-icon name="help-circle-outline"></ion-icon></span>
            <div class="row-body">
              <div class="row-label">Pomoć i podrška</div>
              <div class="row-value muted">FAQ, kontakt</div>
            </div>
            <ion-icon class="row-chev" name="chevron-forward-outline" aria-hidden="true"></ion-icon>
          </button>
        </section>

        <section class="logout-wrap">
          <button type="button" class="btn-logout" (click)="logout()">
            <ion-icon name="log-out-outline" aria-hidden="true"></ion-icon>
            Odjava
          </button>
        </section>

        <div class="footer-note">CarScanner &middot; v2.4.1</div>

        <div class="tab-bar-spacer"></div>
      </div>
    </ion-content>
  `,
  styles: [`
    ion-content.profile-content { --background: var(--bg-0); }

    .scroll { padding-top: 8px; }

    .head {
      padding: 8px 20px 4px;
    }
    .page-title {
      font-family: var(--font-display);
      font-size: 30px; font-weight: 700;
      letter-spacing: -0.03em;
      color: var(--text-primary);
      margin: 0;
    }

    .identity {
      padding: 16px 20px 20px;
      display: flex; align-items: center; gap: 14px;
    }
    .avatar {
      width: 64px; height: 64px;
      border-radius: 999px;
      background: linear-gradient(135deg, #D8FF3C 0%, #3BD4A0 100%);
      color: var(--accent-ink);
      font-weight: 700; font-size: 22px;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .identity-main { flex: 1; min-width: 0; }
    .name {
      font-family: var(--font-display);
      font-size: 20px; font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--text-primary);
    }
    .role {
      font-size: 12px;
      color: var(--text-tertiary);
      letter-spacing: 0.08em;
      text-transform: uppercase;
      font-weight: 600;
      margin-top: 4px;
    }

    .rows-head {
      padding: 16px 20px 8px;
      font-size: 11px;
      font-weight: 700;
      color: var(--text-tertiary);
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }

    .rows {
      margin: 0 20px;
      background: var(--bg-2);
      border: 1px solid var(--border-subtle);
      border-radius: var(--r-md);
      overflow: hidden;
      display: flex; flex-direction: column;
    }
    .rows + .rows { margin-top: 0; }

    .row {
      display: flex; align-items: center; gap: 12px;
      padding: 14px 16px;
      border: none;
      background: transparent;
      color: inherit;
      font-family: inherit;
      text-align: left;
    }
    .row + .row { border-top: 1px solid var(--border-subtle); }
    .row-action { cursor: pointer; width: 100%; }

    .row-icon {
      width: 36px; height: 36px;
      border-radius: 10px;
      background: var(--bg-3);
      color: var(--text-secondary);
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .row-icon ion-icon { font-size: 18px; }

    .row-body { flex: 1; min-width: 0; }
    .row-label {
      font-size: 13px;
      color: var(--text-primary);
      font-weight: 600;
    }
    .row-value {
      font-size: 12px;
      color: var(--text-secondary);
      margin-top: 2px;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .row-value.muted { color: var(--text-tertiary); }

    .row-chev {
      font-size: 18px;
      color: var(--text-tertiary);
    }

    .logout-wrap { padding: 24px 20px 8px; }
    .btn-logout {
      width: 100%;
      height: 54px;
      border-radius: var(--r-pill);
      border: 1px solid rgba(255, 92, 92, 0.3);
      background: var(--status-danger-soft);
      color: var(--status-danger);
      font-family: var(--font-text);
      font-size: 15px; font-weight: 700;
      letter-spacing: -0.01em;
      display: flex; align-items: center; justify-content: center;
      gap: 8px;
      cursor: pointer;
    }
    .btn-logout ion-icon { font-size: 18px; --ionicon-stroke-width: 44px; }

    .footer-note {
      padding: 16px 20px 0;
      text-align: center;
      font-size: 12px;
      color: var(--text-tertiary);
    }

    .tab-bar-spacer { height: 120px; }
  `],
})
export class ProfilePage {
  readonly authStore = inject(AuthStore);

  readonly fullName = computed(() => {
    const u = this.authStore.user();
    const parts = [u?.firstName, u?.lastName].filter(Boolean);
    return parts.length ? parts.join(' ') : 'Korisnik';
  });

  readonly initials = computed(() => {
    const u = this.authStore.user();
    const first = u?.firstName?.[0] ?? '';
    const last = u?.lastName?.[0] ?? '';
    return (first + last).toUpperCase() || 'CS';
  });

  readonly email = computed(() => this.authStore.user()?.email ?? '—');
  readonly role = computed(() => this.authStore.user()?.role ?? 'Agent na terenu');

  constructor() {
    addIcons({
      mailOutline,
      shieldOutline,
      logOutOutline,
      personOutline,
      chevronForwardOutline,
      notificationsOutline,
      moonOutline,
      helpCircleOutline,
    });
  }

  logout(): void {
    this.authStore.logout();
  }
}
