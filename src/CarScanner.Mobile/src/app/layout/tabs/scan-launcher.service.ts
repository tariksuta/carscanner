import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular/standalone';
import { firstValueFrom } from 'rxjs';
import { InspectionService } from '../../features/inspections/services/inspection.service';
import { InspectionStatus } from '../../features/inspections/models/inspection.model';

@Injectable({ providedIn: 'root' })
export class ScanLauncherService {
  private readonly inspectionService = inject(InspectionService);
  private readonly router = inject(Router);
  private readonly toastCtrl = inject(ToastController);

  async launch(): Promise<void> {
    const page = await firstValueFrom(this.inspectionService.getAll({ page: 1, pageSize: 20 }));
    const active = page.items.find(
      (i) => i.status === InspectionStatus.InProgress || i.status === InspectionStatus.Pending,
    );

    if (active) {
      this.router.navigate(['/tabs/inspections', active.id]);
      return;
    }

    const toast = await this.toastCtrl.create({
      message: 'Nema aktivne inspekcije. Otvori listu inspekcija?',
      duration: 3500,
      position: 'top',
      buttons: [
        {
          text: 'Otvori',
          handler: () => {
            this.router.navigate(['/tabs/inspections']);
          },
        },
        { text: 'Otkazi', role: 'cancel' },
      ],
    });
    await toast.present();
  }
}
