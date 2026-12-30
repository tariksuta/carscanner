import { Component, inject, signal } from '@angular/core';
import { DatePipe, CurrencyPipe } from '@angular/common';
import { Router } from '@angular/router';
import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonList,
  IonItem,
  IonLabel,
  IonBadge,
  IonSpinner,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  warningOutline,
  alertCircleOutline,
  checkmarkCircleOutline,
  hourglassOutline,
  cashOutline,
} from 'ionicons/icons';
import { DamageReportService } from '../../services/damage-report.service';
import {
  DamageReport,
  DamageReportStatus,
  DAMAGE_REPORT_STATUS_LABELS,
} from '../../models/damage-report.model';

@Component({
  selector: 'app-damage-report-list',
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title>Stete</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="onRefresh($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      @if (isLoading() && reports().length === 0) {
        <div class="ion-text-center ion-padding" style="margin-top: 3rem;">
          <ion-spinner name="crescent"></ion-spinner>
          <p>Ucitavanje izvjestaja...</p>
        </div>
      } @else if (reports().length === 0) {
        <div class="ion-text-center ion-padding" style="margin-top: 3rem;">
          <ion-icon name="warning-outline" style="font-size: 64px; color: var(--ion-color-medium);"></ion-icon>
          <h2>Nema izvjestaja o stetama</h2>
        </div>
      } @else {
        <ion-list>
          @for (report of reports(); track report.id) {
            <ion-item button detail (click)="openDetail(report.id)">
              <ion-icon
                [name]="getStatusIcon(report.status)"
                slot="start"
                [color]="getStatusColor(report.status)"
              ></ion-icon>
              <ion-label>
                <h2>Report #{{ report.id.slice(0, 8) }}</h2>
                <p>{{ report.requestedAt | date:'dd.MM.yyyy HH:mm' }}</p>
                @if (report.totalEstimatedCost) {
                  <p>
                    <ion-icon name="cash-outline"></ion-icon>
                    Procjena: {{ report.totalEstimatedCost | currency:'EUR' }}
                  </p>
                }
                @if ((report.damageItems?.length ?? 0) > 0) {
                  <p>{{ report.damageItems.length }} otkrivenih ostecenja</p>
                }
              </ion-label>
              <ion-badge slot="end" [color]="getStatusColor(report.status)">
                {{ getStatusLabel(report.status) }}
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
    DatePipe,
    CurrencyPipe,
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
    IonList,
    IonItem,
    IonLabel,
    IonBadge,
    IonSpinner,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
  ],
})
export class DamageReportListPage {
  private readonly damageReportService = inject(DamageReportService);
  private readonly router = inject(Router);

  reports = signal<DamageReport[]>([]);
  isLoading = signal(false);
  hasMore = signal(true);
  currentPage = signal(1);

  constructor() {
    addIcons({
      warningOutline,
      alertCircleOutline,
      checkmarkCircleOutline,
      hourglassOutline,
      cashOutline,
    });
    this.loadReports();
  }

  loadReports(append = false): void {
    this.isLoading.set(true);
    this.damageReportService.getAll({ page: this.currentPage(), pageSize: 15 }).subscribe({
      next: (result) => {
        if (append) {
          this.reports.update((prev) => [...prev, ...result.items]);
        } else {
          this.reports.set(result.items);
        }
        this.hasMore.set(result.hasNextPage);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  onRefresh(event: any): void {
    this.currentPage.set(1);
    this.damageReportService.getAll({ page: 1, pageSize: 15 }).subscribe({
      next: (result) => {
        this.reports.set(result.items);
        this.hasMore.set(result.hasNextPage);
        event.target.complete();
      },
      error: () => event.target.complete(),
    });
  }

  onLoadMore(event: any): void {
    this.currentPage.update((p) => p + 1);
    this.damageReportService.getAll({ page: this.currentPage(), pageSize: 15 }).subscribe({
      next: (result) => {
        this.reports.update((prev) => [...prev, ...result.items]);
        this.hasMore.set(result.hasNextPage);
        event.target.complete();
      },
      error: () => event.target.complete(),
    });
  }

  openDetail(id: string): void {
    this.router.navigate(['/tabs/damage-reports', id]);
  }

  getStatusLabel(status: DamageReportStatus): string {
    return DAMAGE_REPORT_STATUS_LABELS[status] ?? 'Unknown';
  }

  getStatusColor(status: DamageReportStatus): string {
    const colors: Record<DamageReportStatus, string> = {
      [DamageReportStatus.Pending]: 'medium',
      [DamageReportStatus.Analyzing]: 'warning',
      [DamageReportStatus.Completed]: 'success',
      [DamageReportStatus.NoDamageFound]: 'success',
      [DamageReportStatus.DamageDetected]: 'danger',
      [DamageReportStatus.Failed]: 'danger',
    };
    return colors[status] ?? 'medium';
  }

  getStatusIcon(status: DamageReportStatus): string {
    const icons: Record<DamageReportStatus, string> = {
      [DamageReportStatus.Pending]: 'hourglass-outline',
      [DamageReportStatus.Analyzing]: 'hourglass-outline',
      [DamageReportStatus.Completed]: 'checkmark-circle-outline',
      [DamageReportStatus.NoDamageFound]: 'checkmark-circle-outline',
      [DamageReportStatus.DamageDetected]: 'alert-circle-outline',
      [DamageReportStatus.Failed]: 'warning-outline',
    };
    return icons[status] ?? 'warning-outline';
  }
}
