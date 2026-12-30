import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import {
  FUEL_OPTIONS,
  GEAR_OPTIONS,
  ImportItemDto,
  VehicleExtractDto,
} from '../models/vehicle-import.model';

interface FormState {
  brand: string;
  model: string;
  year: number | null;
  licensePlate: string;
  vin: string;
  color: string;
  currentMileage: number | null;
  fuel: string;
  gear: string;
  powerKw: number | null;
  seats: number | null;
  imageUrls: string[];
}

type RequiredField =
  | 'brand'
  | 'model'
  | 'year'
  | 'licensePlate'
  | 'vin'
  | 'fuel'
  | 'gear'
  | 'seats';

type FieldErrors = Partial<Record<RequiredField, string>>;

const REQUIRED_MSG = 'Obavezno polje';
const REQUIRED_FIELDS: readonly RequiredField[] = [
  'brand',
  'model',
  'year',
  'licensePlate',
  'vin',
  'fuel',
  'gear',
  'seats',
];
const FIELD_LABELS: Record<RequiredField, string> = {
  brand: 'Marka',
  model: 'Model',
  year: 'Godina',
  licensePlate: 'Tablice',
  vin: 'VIN',
  fuel: 'Gorivo',
  gear: 'Mjenjač',
  seats: 'Broj sjedišta',
};

const EMPTY_FORM: FormState = {
  brand: '',
  model: '',
  year: null,
  licensePlate: '',
  vin: '',
  color: '',
  currentMileage: null,
  fuel: '',
  gear: '',
  powerKw: null,
  seats: null,
  imageUrls: [],
};

@Component({
  selector: 'app-import-item-edit-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ModalComponent],
  template: `
    <app-modal
      [isOpen]="isOpen()"
      title="Uredi vozilo prije importa"
      [subtitle]="item()?.sourceUrl ?? null"
      size="lg"
      (close)="close.emit()"
    >
      <form class="cs-form" (ngSubmit)="onSave()" (input)="onInteract()" (change)="onInteract()">
        @if (errorList().length) {
          <div class="cs-alert" role="alert">
            <div class="cs-alert-title">
              {{
                errorList().length === 1
                  ? 'Jedno polje nije ispravno popunjeno'
                  : errorList().length + ' polja nisu ispravno popunjena'
              }}
            </div>
            <ul class="cs-alert-list">
              @for (e of errorList(); track e) {
                <li>{{ e }}</li>
              }
            </ul>
          </div>
        }

        <div class="cs-grid">
          <label class="cs-field" [class.has-error]="fieldErrors().brand">
            <span class="cs-field-label">Marka *</span>
            <input type="text" [(ngModel)]="form.brand" name="brand" />
            @if (fieldErrors().brand) {
              <span class="cs-field-err">{{ fieldErrors().brand }}</span>
            }
          </label>
          <label class="cs-field" [class.has-error]="fieldErrors().model">
            <span class="cs-field-label">Model *</span>
            <input type="text" [(ngModel)]="form.model" name="model" />
            @if (fieldErrors().model) {
              <span class="cs-field-err">{{ fieldErrors().model }}</span>
            }
          </label>
          <label class="cs-field" [class.has-error]="fieldErrors().year">
            <span class="cs-field-label">Godina *</span>
            <input type="number" [(ngModel)]="form.year" name="year" min="1900" [max]="maxYear" />
            @if (fieldErrors().year) {
              <span class="cs-field-err">{{ fieldErrors().year }}</span>
            }
          </label>
          <label class="cs-field">
            <span class="cs-field-label">Boja</span>
            <input type="text" [(ngModel)]="form.color" name="color" />
          </label>
          <label class="cs-field" [class.has-error]="fieldErrors().licensePlate">
            <span class="cs-field-label">Tablice *</span>
            <input type="text" [(ngModel)]="form.licensePlate" name="licensePlate" />
            @if (fieldErrors().licensePlate) {
              <span class="cs-field-err">{{ fieldErrors().licensePlate }}</span>
            }
          </label>
          <label class="cs-field" [class.has-error]="fieldErrors().vin">
            <span class="cs-field-label">VIN * (17 znakova)</span>
            <input
              type="text"
              [(ngModel)]="form.vin"
              name="vin"
              maxlength="17"
              minlength="17"
              class="mono"
            />
            @if (fieldErrors().vin) {
              <span class="cs-field-err">{{ fieldErrors().vin }}</span>
            }
          </label>
          <label class="cs-field">
            <span class="cs-field-label">Kilometraža</span>
            <input type="number" [(ngModel)]="form.currentMileage" name="currentMileage" min="0" />
          </label>
          <label class="cs-field">
            <span class="cs-field-label">Snaga (kW)</span>
            <input type="number" [(ngModel)]="form.powerKw" name="powerKw" min="1" />
          </label>
          <label class="cs-field" [class.has-error]="fieldErrors().fuel">
            <span class="cs-field-label">Gorivo *</span>
            <select [(ngModel)]="form.fuel" name="fuel">
              <option value="">— odaberi —</option>
              @for (opt of fuelOptions; track opt.value) {
                <option [value]="opt.value">{{ opt.label }}</option>
              }
            </select>
            @if (fieldErrors().fuel) {
              <span class="cs-field-err">{{ fieldErrors().fuel }}</span>
            }
          </label>
          <label class="cs-field" [class.has-error]="fieldErrors().gear">
            <span class="cs-field-label">Mjenjač *</span>
            <select [(ngModel)]="form.gear" name="gear">
              <option value="">— odaberi —</option>
              @for (opt of gearOptions; track opt.value) {
                <option [value]="opt.value">{{ opt.label }}</option>
              }
            </select>
            @if (fieldErrors().gear) {
              <span class="cs-field-err">{{ fieldErrors().gear }}</span>
            }
          </label>
          <label class="cs-field" [class.has-error]="fieldErrors().seats">
            <span class="cs-field-label">Broj sjedišta * (1-9)</span>
            <input type="number" [(ngModel)]="form.seats" name="seats" min="1" max="9" />
            @if (fieldErrors().seats) {
              <span class="cs-field-err">{{ fieldErrors().seats }}</span>
            }
          </label>
        </div>

        @if (form.imageUrls.length > 0) {
          <div class="cs-images">
            <span class="cs-field-label">Slike ({{ form.imageUrls.length }})</span>
            <div class="cs-image-grid">
              @for (url of form.imageUrls; track url; let i = $index) {
                <div class="cs-image">
                  <img [src]="url" [alt]="'Slika ' + (i + 1)" loading="lazy" />
                  <button type="button" class="cs-remove" (click)="removeImage(i)" title="Ukloni">
                    ×
                  </button>
                </div>
              }
            </div>
          </div>
        }
      </form>

      <div modal-footer>
        <button type="button" class="cs-btn-ghost" (click)="close.emit()">Otkaži</button>
        <button type="button" class="cs-btn-primary" (click)="onSave()">
          Sačuvaj izmjene
        </button>
      </div>
    </app-modal>
  `,
  styles: [
    `
      .cs-form {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .cs-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 12px 14px;
      }
      .cs-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .cs-field-label {
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--cs-text-quaternary);
      }
      .cs-field input,
      .cs-field select {
        background: var(--cs-bg-2);
        border: 1px solid var(--cs-border);
        border-radius: 8px;
        padding: 8px 10px;
        font-family: var(--font-text);
        font-size: 13px;
        color: var(--cs-text-primary);
        outline: none;
      }
      .cs-field input.mono {
        font-family: var(--font-mono);
        font-size: 12px;
      }
      .cs-field input:focus,
      .cs-field select:focus {
        border-color: var(--cs-accent);
        box-shadow: 0 0 0 3px rgba(216, 255, 60, 0.18);
      }
      .cs-images {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .cs-image-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
        gap: 8px;
      }
      .cs-image {
        position: relative;
        aspect-ratio: 4 / 3;
        border-radius: 8px;
        overflow: hidden;
        background: var(--cs-bg-2);
        border: 1px solid var(--cs-border);
      }
      .cs-image img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .cs-remove {
        position: absolute;
        top: 4px;
        right: 4px;
        width: 22px;
        height: 22px;
        border-radius: 999px;
        background: rgba(0, 0, 0, 0.6);
        color: #fff;
        border: none;
        font-size: 16px;
        line-height: 1;
        cursor: pointer;
      }
      .cs-field.has-error input,
      .cs-field.has-error select {
        border-color: var(--cs-status-danger);
      }
      .cs-field-err {
        font-size: 11px;
        color: var(--cs-status-danger);
      }
      .cs-alert {
        background: var(--cs-status-danger-soft);
        border: 1px solid var(--cs-status-danger);
        border-radius: 9px;
        padding: 10px 14px;
      }
      .cs-alert-title {
        font-size: 13px;
        font-weight: 600;
        color: var(--cs-status-danger);
      }
      .cs-alert-list {
        margin: 6px 0 0;
        padding-left: 18px;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .cs-alert-list li {
        font-size: 12px;
        color: var(--cs-text-secondary);
      }
      .cs-btn-primary {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 8px 14px;
        border-radius: 8px;
        background: var(--cs-accent);
        border: none;
        color: var(--cs-accent-ink);
        font-family: var(--font-text);
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      .cs-btn-primary:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .cs-btn-ghost {
        background: transparent;
        border: 1px solid var(--cs-border);
        border-radius: 8px;
        padding: 8px 14px;
        color: var(--cs-text-primary);
        font-family: var(--font-text);
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
    `,
  ],
})
export class ImportItemEditModalComponent {
  readonly isOpen = input.required<boolean>();
  readonly item = input<(ImportItemDto & { parsed: VehicleExtractDto | null }) | null>(null);
  readonly save = output<VehicleExtractDto>();
  readonly close = output<void>();

  protected readonly fuelOptions = FUEL_OPTIONS;
  protected readonly gearOptions = GEAR_OPTIONS;
  protected readonly maxYear = new Date().getFullYear() + 1;

  protected form: FormState = { ...EMPTY_FORM, imageUrls: [] };
  private readonly submitted = signal(false);
  protected readonly fieldErrors = signal<FieldErrors>({});
  protected readonly errorList = computed<string[]>(() => {
    const errs = this.fieldErrors();
    return REQUIRED_FIELDS.filter((f) => errs[f]).map(
      (f) => `${FIELD_LABELS[f]}: ${errs[f]!.toLowerCase()}`,
    );
  });

  constructor() {
    effect(() => {
      const it = this.item();
      if (it?.parsed) {
        const p = it.parsed;
        this.form = {
          brand: p.brand ?? '',
          model: p.model ?? '',
          year: p.year ?? null,
          licensePlate: p.licensePlate ?? '',
          vin: p.vin ?? '',
          color: p.color ?? '',
          currentMileage: p.currentMileage ?? null,
          fuel: p.fuel ?? '',
          gear: p.gear ?? '',
          powerKw: p.powerKw ?? null,
          seats: p.seats ?? null,
          imageUrls: [...(p.imageUrls ?? [])],
        };
      } else {
        this.form = { ...EMPTY_FORM, imageUrls: [] };
      }
      this.submitted.set(false);
      this.fieldErrors.set({});
    });
  }

  protected removeImage(index: number): void {
    this.form.imageUrls = this.form.imageUrls.filter((_, i) => i !== index);
  }

  /** Nakon prvog pokušaja spremanja, osvježi greške dok korisnik ispravlja polja. */
  protected onInteract(): void {
    if (this.submitted()) this.fieldErrors.set(this.validate());
  }

  protected onSave(): void {
    this.submitted.set(true);
    const errors = this.validate();
    this.fieldErrors.set(errors);
    if (Object.keys(errors).length > 0) return;

    const payload: VehicleExtractDto = {
      brand: this.form.brand.trim(),
      model: this.form.model.trim(),
      year: this.form.year,
      licensePlate: this.form.licensePlate.trim(),
      vin: this.form.vin.trim().toUpperCase(),
      color: this.form.color.trim() || null,
      currentMileage: this.form.currentMileage,
      fuel: this.form.fuel || null,
      gear: this.form.gear || null,
      powerKw: this.form.powerKw,
      seats: this.form.seats,
      imageUrls: this.form.imageUrls,
    };

    this.save.emit(payload);
  }

  private validate(): FieldErrors {
    const f = this.form;
    const e: FieldErrors = {};
    if (!f.brand.trim()) e.brand = REQUIRED_MSG;
    if (!f.model.trim()) e.model = REQUIRED_MSG;
    if (!f.year) e.year = REQUIRED_MSG;
    else if (f.year < 1900 || f.year > this.maxYear)
      e.year = `Godina mora biti između 1900 i ${this.maxYear}`;
    if (!f.licensePlate.trim()) e.licensePlate = REQUIRED_MSG;
    if (!f.vin.trim()) e.vin = REQUIRED_MSG;
    else if (f.vin.trim().length !== 17) e.vin = 'VIN mora imati tačno 17 znakova';
    if (!f.fuel) e.fuel = REQUIRED_MSG;
    if (!f.gear) e.gear = REQUIRED_MSG;
    if (!f.seats) e.seats = REQUIRED_MSG;
    else if (f.seats < 1 || f.seats > 9) e.seats = 'Broj sjedišta mora biti između 1 i 9';
    return e;
  }
}
