import { RentalStatus } from '../../features/rentals/models/rental.model';
import { InspectionStatus } from '../../features/inspections/models/inspection.model';
import { DamageReportStatus, DamageSeverity } from '../../features/damage-reports/models/damage-report.model';
import { VehicleStatus } from '../../features/vehicles/models/vehicle.model';

export type StatusTone = 'pending' | 'active' | 'danger' | 'info' | 'neutral' | 'accent';

export function rentalStatusTone(status: RentalStatus): StatusTone {
  switch (status) {
    case RentalStatus.Pending:           return 'pending';
    case RentalStatus.PickupInProgress:  return 'info';
    case RentalStatus.Active:            return 'active';
    case RentalStatus.ReturnInProgress:  return 'info';
    case RentalStatus.Completed:         return 'neutral';
    case RentalStatus.Cancelled:         return 'danger';
    default:                             return 'neutral';
  }
}

export function rentalStatusLabelBs(status: RentalStatus): string {
  switch (status) {
    case RentalStatus.Pending:           return 'Na čekanju';
    case RentalStatus.PickupInProgress:  return 'Preuzimanje';
    case RentalStatus.Active:            return 'Aktivan';
    case RentalStatus.ReturnInProgress:  return 'Povrat';
    case RentalStatus.Completed:         return 'Završen';
    case RentalStatus.Cancelled:         return 'Otkazan';
    default:                             return 'Nepoznato';
  }
}

export function inspectionStatusTone(status: InspectionStatus): StatusTone {
  switch (status) {
    case InspectionStatus.Pending:         return 'pending';
    case InspectionStatus.InProgress:      return 'info';
    case InspectionStatus.PhotosUploaded:  return 'accent';
    case InspectionStatus.Completed:       return 'active';
    default:                               return 'neutral';
  }
}

export function damageStatusTone(status: DamageReportStatus): StatusTone {
  switch (status) {
    case DamageReportStatus.Pending:         return 'pending';
    case DamageReportStatus.Analyzing:       return 'info';
    case DamageReportStatus.Completed:       return 'active';
    case DamageReportStatus.NoDamageFound:   return 'active';
    case DamageReportStatus.DamageDetected:  return 'danger';
    case DamageReportStatus.Failed:          return 'danger';
    default:                                 return 'neutral';
  }
}

export function vehicleStatusTone(status: VehicleStatus): StatusTone {
  switch (status) {
    case VehicleStatus.Available:      return 'active';
    case VehicleStatus.Rented:         return 'info';
    case VehicleStatus.InMaintenance:  return 'pending';
    case VehicleStatus.OutOfService:   return 'danger';
    default:                           return 'neutral';
  }
}

export function vehicleStatusLabelBs(status: VehicleStatus): string {
  switch (status) {
    case VehicleStatus.Available:      return 'Dostupno';
    case VehicleStatus.Rented:         return 'Iznajmljeno';
    case VehicleStatus.InMaintenance:  return 'Na servisu';
    case VehicleStatus.OutOfService:   return 'Van upotrebe';
    default:                           return 'Nepoznato';
  }
}

export function severityColor(severity: DamageSeverity): string {
  switch (severity) {
    case DamageSeverity.Minor:     return 'var(--sev-minor)';
    case DamageSeverity.Moderate:  return 'var(--sev-moderate)';
    case DamageSeverity.Severe:    return 'var(--sev-severe)';
  }
}
