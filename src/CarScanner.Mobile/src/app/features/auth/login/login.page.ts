import { Component, inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { IonContent, IonIcon, IonSpinner } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  shieldOutline,
  fingerPrintOutline,
  arrowForwardOutline,
  checkmarkOutline,
} from 'ionicons/icons';
import { AuthStore } from '../../../core/auth/store/auth.store';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, IonContent, IonIcon, IonSpinner],
  template: `
    <ion-content [fullscreen]="true" class="login-content">
      <div class="ambient ambient-accent"></div>
      <div class="ambient ambient-info"></div>

      <form class="login-container" [formGroup]="loginForm" (ngSubmit)="onSubmit()">
        <div class="brand-row">
          <div class="brand-mark">
            <ion-icon name="shield-outline" aria-hidden="true"></ion-icon>
          </div>
          <div>
            <div class="brand-name">CarScanner</div>
            <div class="brand-sub">Field Agent</div>
          </div>
        </div>

        <div class="hero">
          <div class="eyebrow">Dobrodošli nazad</div>
          <h1 class="title">
            Skeniraj.<br />
            Dokumentuj.<br />
            <span class="muted">Bez sporova.</span>
          </h1>
          <p class="subtitle">Prijavi se da nastaviš sa inspekcijama i damage report-ima.</p>
        </div>

        <div class="fields">
          <label class="field">
            <span class="field-label">Email</span>
            <input
              type="email"
              formControlName="email"
              autocomplete="email"
              inputmode="email"
              placeholder="vase@email.com"
            />
          </label>

          <label class="field">
            <span class="field-label">Lozinka</span>
            <input
              [type]="showPassword ? 'text' : 'password'"
              formControlName="password"
              autocomplete="current-password"
              placeholder="Unesite lozinku"
            />
            <button type="button" class="toggle-password" (click)="showPassword = !showPassword">
              {{ showPassword ? 'Sakrij' : 'Prikaži' }}
            </button>
          </label>
        </div>

        <div class="row-controls">
          <label class="remember">
            <input type="checkbox" formControlName="remember" />
            <span class="check-box" aria-hidden="true">
              <ion-icon name="checkmark-outline"></ion-icon>
            </span>
            Zapamti me
          </label>
          <a class="forgot" href="#">Zaboravljena?</a>
        </div>

        @if (authStore.error()) {
          <div class="error-text">{{ authStore.error() }}</div>
        }

        <div class="spacer"></div>

        <button type="submit" class="btn btn-primary" [disabled]="loginForm.invalid || authStore.isLoading()">
          @if (authStore.isLoading()) {
            <ion-spinner name="crescent"></ion-spinner>
          } @else {
            Prijavi se
            <ion-icon name="arrow-forward-outline" aria-hidden="true"></ion-icon>
          }
        </button>

        <!-- biometric auth — phase 7 (no Capacitor Biometric plugin installed yet) -->
        <button type="button" class="btn btn-ghost" (click)="onSubmit()">
          <ion-icon name="finger-print-outline" aria-hidden="true"></ion-icon>
          Prijava otiskom
        </button>

        <div class="footer-note">CarScanner • v2.4.1</div>
      </form>
    </ion-content>
  `,
  styles: [`
    ion-content.login-content {
      --background: #07080A;
    }

    .ambient {
      position: absolute;
      width: 500px;
      height: 500px;
      border-radius: 999px;
      pointer-events: none;
    }
    .ambient-accent {
      top: -200px;
      left: -100px;
      background: radial-gradient(circle, rgba(216, 255, 60, 0.12) 0%, transparent 60%);
    }
    .ambient-info {
      bottom: -180px;
      right: -120px;
      width: 460px;
      height: 460px;
      background: radial-gradient(circle, rgba(91, 159, 255, 0.08) 0%, transparent 60%);
    }

    .login-container {
      position: relative;
      min-height: 100%;
      display: flex;
      flex-direction: column;
      padding: 32px 24px calc(24px + env(safe-area-inset-bottom));
      box-sizing: border-box;
    }

    .brand-row {
      padding-top: 40px;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .brand-mark {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      background: var(--accent);
      color: var(--accent-ink);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 8px 20px rgba(216, 255, 60, 0.25);
    }
    .brand-mark ion-icon { font-size: 22px; --ionicon-stroke-width: 44px; }
    .brand-name { font-size: 18px; font-weight: 700; letter-spacing: -0.02em; color: var(--text-primary); }
    .brand-sub {
      font-size: 11px;
      color: var(--text-tertiary);
      letter-spacing: 0.1em;
      text-transform: uppercase;
      font-weight: 500;
    }

    .hero { margin-top: 60px; }
    .eyebrow {
      font-size: 12px;
      font-weight: 600;
      color: var(--accent);
      letter-spacing: 0.12em;
      text-transform: uppercase;
      margin-bottom: 14px;
    }
    .title {
      font-family: var(--font-display);
      font-size: 36px;
      font-weight: 700;
      letter-spacing: -0.03em;
      line-height: 1.05;
      margin: 0;
      color: var(--text-primary);
    }
    .title .muted { color: var(--text-tertiary); }
    .subtitle {
      color: var(--text-secondary);
      font-size: 14px;
      margin: 14px 0 0;
      line-height: 1.5;
    }

    .fields {
      margin-top: 36px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .field {
      position: relative;
      background: var(--bg-2);
      border-radius: var(--r-md);
      padding: 12px 14px;
      border: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .field-label {
      font-size: 10px;
      color: var(--text-tertiary);
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .field input {
      background: transparent;
      border: none;
      outline: none;
      color: var(--text-primary);
      font-family: var(--font-text);
      font-size: 15px;
      padding: 0;
    }
    .field input::placeholder { color: var(--text-quaternary); }
    .toggle-password {
      position: absolute;
      right: 14px;
      top: 50%;
      transform: translateY(-50%);
      background: transparent;
      border: none;
      color: var(--text-tertiary);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      padding: 4px 6px;
    }

    .row-controls {
      margin-top: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .remember {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--text-secondary);
      font-size: 13px;
      cursor: pointer;
    }
    .remember input[type="checkbox"] {
      position: absolute;
      opacity: 0;
      pointer-events: none;
    }
    .check-box {
      width: 18px;
      height: 18px;
      border-radius: 5px;
      background: var(--bg-3);
      border: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: center;
      color: transparent;
    }
    .check-box ion-icon { font-size: 12px; --ionicon-stroke-width: 56px; }
    .remember input:checked + .check-box {
      background: var(--accent);
      border-color: var(--accent);
      color: var(--accent-ink);
    }
    .forgot {
      color: var(--text-primary);
      font-size: 13px;
      font-weight: 600;
      text-decoration: none;
    }

    .error-text {
      margin-top: 16px;
      color: var(--status-danger);
      font-size: 13px;
      text-align: center;
    }

    .spacer { flex: 1; min-height: 32px; }

    .btn {
      height: 54px;
      border-radius: var(--r-pill);
      border: none;
      font-family: var(--font-text);
      font-size: 15px;
      font-weight: 700;
      letter-spacing: -0.01em;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      cursor: pointer;
    }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn ion-icon { font-size: 18px; }

    .btn-primary {
      background: var(--accent);
      color: var(--accent-ink);
      margin-bottom: 12px;
    }
    .btn-primary ion-icon { --ionicon-stroke-width: 44px; }

    .btn-ghost {
      background: var(--bg-2);
      color: var(--text-primary);
      border: 1px solid var(--border);
      font-weight: 600;
    }
    .btn-ghost ion-icon { font-size: 20px; }

    .footer-note {
      text-align: center;
      margin-top: 14px;
      font-size: 12px;
      color: var(--text-tertiary);
    }
  `],
})
export class LoginPage {
  readonly authStore = inject(AuthStore);
  private readonly fb = inject(FormBuilder);

  showPassword = false;

  loginForm: FormGroup = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    remember: [true],
  });

  constructor() {
    addIcons({ shieldOutline, fingerPrintOutline, arrowForwardOutline, checkmarkOutline });
  }

  onSubmit(): void {
    if (this.loginForm.valid) {
      const { email, password } = this.loginForm.value;
      this.authStore.login({ email, password });
    }
  }
}
