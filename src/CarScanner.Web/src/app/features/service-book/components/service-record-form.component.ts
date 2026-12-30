import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ServiceBookService } from '../services/service-book.service';
import { VehicleService } from '../../vehicles/services/vehicle.service';
import {
  CreateServiceRecordRequest,
  ServiceRecordType,
  SERVICE_RECORD_TYPE_LABELS,
  UpdateServiceRecordRequest,
} from '../models/service-book.model';
import { Vehicle } from '../../vehicles/models/vehicle.model';
import { FormShellComponent } from '../../../shared/components/form-shell/form-shell.component';
import { FormFieldComponent } from '../../../shared/components/form-field/form-field.component';

interface FormState {
  vehicleId: string;
  serviceDate: string;
  mileageAtService: number;
  type: ServiceRecordType;
  cost: number;
  currency: string;
  description: string;
  workshopName: string;
  workshopContact: string;
}

type RequiredField = 'vehicleId' | 'serviceDate' | 'mileageAtService' | 'cost';

const REQUIRED_MSG = 'Obavezno polje';
const NEGATIVE_MSG = 'Ne može biti negativno';
const FIELD_LABELS: Record<RequiredField, string> = {
  vehicleId: 'Vozilo',
  serviceDate: 'Datum servisa',
  mileageAtService: 'Kilometraža',
  cost: 'Cijena',
};

@Component({
  selector: 'app-service-record-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, FormShellComponent, FormFieldComponent],
  template: `
    <app-form-shell
      [title]="isEdit() ? 'Uredi servis' : 'Dodaj servis'"
      subtitle="Unesi detalje o izvršenom servisu vozila"
      [submitLabel]="submitting() ? 'Spremanje…' : 'Spremi'"
      [submitDisabled]="submitting()"
      [errors]="errors()"
      [statusLabel]="isEdit() ? 'Izmjena' : null"
      statusVariant="info"
      (submitted)="onSubmit()"
      (cancelled)="onCancel()"
    >
      @if (errorMessage()) {
        <div class="cs-server-error">{{ errorMessage() }}</div>
      }

      <section class="cs-card cs-pad">
        <h3 class="cs-sect-title">Detalji servisa</h3>
        <div class="cs-2col">
          <app-form-field label="Vozilo" [required]="true" [error]="errorFor('vehicleId')">
            <select
              [ngModel]="state().vehicleId"
              name="vehicleId"
              [disabled]="isEdit()"
              (ngModelChange)="onVehicleChange($event)"
            >
              <option value="">— odaberi vozilo —</option>
              @for (v of vehicles(); track v.id) {
                <option [value]="v.id">{{ v.brand }} {{ v.model }} ({{ v.licensePlate }})</option>
              }
            </select>
          </app-form-field>

          <app-form-field label="Tip servisa" [required]="true">
            <select [ngModel]="state().type" name="type" (ngModelChange)="upd('type', +$event)">
              @for (opt of typeOptions; track opt.value) {
                <option [value]="opt.value">{{ opt.label }}</option>
              }
            </select>
          </app-form-field>

          <app-form-field label="Datum servisa" [required]="true" [error]="errorFor('serviceDate')">
            <input
              type="date"
              [ngModel]="state().serviceDate"
              name="serviceDate"
              (ngModelChange)="upd('serviceDate', $event)"
            />
          </app-form-field>

          <app-form-field
            label="Kilometraža (km)"
            [required]="true"
            [hint]="mileageHint()"
            [error]="errorFor('mileageAtService')"
          >
            <input
              type="number"
              min="0"
              [ngModel]="state().mileageAtService"
              name="mileage"
              (ngModelChange)="upd('mileageAtService', +$event)"
            />
          </app-form-field>

          <app-form-field label="Cijena" [required]="true" [error]="errorFor('cost')">
            <input
              type="number"
              min="0"
              step="0.01"
              [ngModel]="state().cost"
              name="cost"
              (ngModelChange)="upd('cost', +$event)"
            />
          </app-form-field>

          <app-form-field label="Valuta">
            <input
              type="text"
              maxlength="3"
              [ngModel]="state().currency"
              name="currency"
              (ngModelChange)="upd('currency', $event)"
            />
          </app-form-field>

          <app-form-field label="Opis" class="cs-col-2">
            <textarea
              rows="3"
              [ngModel]="state().description"
              name="description"
              (ngModelChange)="upd('description', $event)"
              placeholder="Šta je urađeno na servisu…"
            ></textarea>
          </app-form-field>

          <app-form-field label="Naziv servisa">
            <input
              type="text"
              [ngModel]="state().workshopName"
              name="workshopName"
              (ngModelChange)="upd('workshopName', $event)"
            />
          </app-form-field>

          <app-form-field label="Kontakt servisa">
            <input
              type="text"
              [ngModel]="state().workshopContact"
              name="workshopContact"
              (ngModelChange)="upd('workshopContact', $event)"
            />
          </app-form-field>
        </div>
      </section>
    </app-form-shell>
  `,
  styles: [
    `
      .cs-card {
        border-radius: 14px;
        background: var(--cs-bg-1);
        border: 1px solid var(--cs-border-subtle);
      }
      .cs-pad {
        padding: 20px;
      }
      .cs-sect-title {
        font-family: var(--font-display);
        font-size: 11px;
        font-weight: 700;
        color: var(--cs-text-tertiary);
        letter-spacing: 0.08em;
        text-transform: uppercase;
        margin: 0 0 16px;
      }
      .cs-2col {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 14px;
      }
      @media (max-width: 700px) {
        .cs-2col {
          grid-template-columns: 1fr;
        }
      }
      .cs-col-2 {
        grid-column: span 2;
      }
      .cs-server-error {
        background: var(--cs-status-danger-soft);
        border: 1px solid var(--cs-status-danger);
        color: var(--cs-status-danger);
        padding: 12px 14px;
        border-radius: 11px;
        font-size: 13px;
      }
    `,
  ],
})
export class ServiceRecordFormComponent implements OnInit {
  private readonly serviceBook = inject(ServiceBookService);
  private readonly vehicleService = inject(VehicleService);
  private readonly router = inject(Router);

  readonly recordId = input<string | null>(null);
  readonly initialVehicleId = input<string | null>(null);
  readonly saved = output<string>();

  protected readonly state = signal<FormState>({
    vehicleId: '',
    serviceDate: this.todayIso(),
    mileageAtService: 0,
    type: ServiceRecordType.RegularService,
    cost: 0,
    currency: 'BAM',
    description: '',
    workshopName: '',
    workshopContact: '',
  });
  protected readonly vehicles = signal<Vehicle[]>([]);
  protected readonly submitting = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly isEdit = computed(() => !!this.recordId());

  private fieldError(field: RequiredField): string | null {
    const s = this.state();
    switch (field) {
      case 'vehicleId':
        return s.vehicleId ? null : REQUIRED_MSG;
      case 'serviceDate':
        return s.serviceDate ? null : REQUIRED_MSG;
      case 'mileageAtService':
        return s.mileageAtService >= 0 ? null : NEGATIVE_MSG;
      case 'cost':
        return s.cost >= 0 ? null : NEGATIVE_MSG;
    }
  }

  protected readonly canSubmit = computed<boolean>(() =>
    (Object.keys(FIELD_LABELS) as RequiredField[]).every((f) => !this.fieldError(f)),
  );

  protected readonly errors = computed<string[]>(() => {
    if (!this.submitted()) return [];
    return (Object.keys(FIELD_LABELS) as RequiredField[])
      .map((f) => ({ f, msg: this.fieldError(f) }))
      .filter((x) => x.msg)
      .map((x) => `${FIELD_LABELS[x.f]}: ${x.msg!.toLowerCase()}`);
  });

  protected errorFor(field: RequiredField): string | null {
    if (!this.submitted()) return null;
    return this.fieldError(field);
  }

  protected readonly selectedVehicleCurrentMileage = computed<number | null>(() => {
    const id = this.state().vehicleId;
    if (!id) return null;
    const vehicle = this.vehicles().find((v) => v.id === id);
    return vehicle?.currentMileage ?? null;
  });

  protected readonly mileageHint = computed<string | null>(() => {
    const km = this.selectedVehicleCurrentMileage();
    return km === null ? null : `trenutno: ${km.toLocaleString('bs-BA')} km`;
  });

  protected readonly typeOptions = Object.entries(SERVICE_RECORD_TYPE_LABELS).map(([k, v]) => ({
    value: Number(k) as ServiceRecordType,
    label: v,
  }));

  ngOnInit(): void {
    this.vehicleService.getAll({ page: 1, pageSize: 100 }).subscribe({
      next: (res) => {
        this.vehicles.set(res.items);
        // Vehicles tek sad stigli — ako je vec selektovan vehicleId (preko initialVehicleId
        // ili jer nije edit mode), popuni mileage iz kilometraže odabranog vozila.
        this.maybeAutoFillMileage();
      },
    });

    const initVehicle = this.initialVehicleId();
    if (initVehicle) this.upd('vehicleId', initVehicle);

    const id = this.recordId();
    if (id) {
      this.serviceBook.getRecordById(id).subscribe({
        next: (r) => {
          this.state.set({
            vehicleId: r.vehicleId,
            serviceDate: r.serviceDate.substring(0, 10),
            mileageAtService: r.mileageAtService,
            type: r.type,
            cost: r.cost,
            currency: r.currency,
            description: r.description ?? '',
            workshopName: r.workshopName ?? '',
            workshopContact: r.workshopContact ?? '',
          });
        },
      });
    }
  }

  protected onVehicleChange(vehicleId: string): void {
    this.upd('vehicleId', vehicleId);
    this.maybeAutoFillMileage();
  }

  /**
   * Auto-popuni mileage iz Vehicle.currentMileage kad korisnik izabere vozilo.
   * Preskoči ako: (a) edit mode (poštuj postojeću vrijednost),
   * (b) korisnik je već ručno upisao vrijednost veću od trenutne kilometraže.
   */
  private maybeAutoFillMileage(): void {
    if (this.isEdit()) return;
    const vehicleId = this.state().vehicleId;
    if (!vehicleId) return;
    const vehicle = this.vehicles().find((v) => v.id === vehicleId);
    if (!vehicle) return;
    const currentValue = this.state().mileageAtService;
    if (currentValue >= vehicle.currentMileage) return;
    this.upd('mileageAtService', vehicle.currentMileage);
  }

  protected upd<K extends keyof FormState>(key: K, value: FormState[K]): void {
    this.state.update((s) => ({ ...s, [key]: value }));
  }

  protected onSubmit(): void {
    this.submitted.set(true);
    if (!this.canSubmit() || this.submitting()) return;

    this.submitting.set(true);
    this.errorMessage.set(null);

    const s = this.state();
    const id = this.recordId();

    if (id) {
      const req: UpdateServiceRecordRequest = {
        serviceDate: s.serviceDate,
        mileageAtService: s.mileageAtService,
        type: s.type,
        cost: s.cost,
        currency: s.currency,
        description: s.description || undefined,
        workshopName: s.workshopName || undefined,
        workshopContact: s.workshopContact || undefined,
      };
      this.serviceBook.updateRecord(id, req).subscribe({
        next: () => {
          this.submitting.set(false);
          this.saved.emit(id);
        },
        error: (err) => this.handleError(err),
      });
    } else {
      const req: CreateServiceRecordRequest = {
        vehicleId: s.vehicleId,
        serviceDate: s.serviceDate,
        mileageAtService: s.mileageAtService,
        type: s.type,
        cost: s.cost,
        currency: s.currency,
        description: s.description || undefined,
        workshopName: s.workshopName || undefined,
        workshopContact: s.workshopContact || undefined,
      };
      this.serviceBook.createRecord(req).subscribe({
        next: (res) => {
          this.submitting.set(false);
          this.saved.emit(res.serviceRecordId);
        },
        error: (err) => this.handleError(err),
      });
    }
  }

  protected onCancel(): void {
    this.router.navigate(['/service-book/records']);
  }

  private handleError(err: unknown): void {
    this.submitting.set(false);
    const msg = (err as { error?: { message?: string } })?.error?.message;
    this.errorMessage.set(msg ?? 'Greška pri spremanju.');
  }

  private todayIso(): string {
    return new Date().toISOString().substring(0, 10);
  }
}
