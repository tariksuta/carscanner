export type VehicleImportJobStatus =
  | 'AwaitingConfirmation'
  | 'Extracting'
  | 'ReadyForReview'
  | 'PartiallyCommitted'
  | 'Committed'
  | 'Failed'
  | 'Cancelled';

export type VehicleImportItemStatus =
  | 'Discovered'
  | 'Extracted'
  | 'Edited'
  | 'Rejected'
  | 'Committed'
  | 'Failed';

export const JOB_STATUS_LABELS: Record<VehicleImportJobStatus, string> = {
  AwaitingConfirmation: 'Čeka potvrdu',
  Extracting: 'Ekstrakcija u toku',
  ReadyForReview: 'Spremno za pregled',
  PartiallyCommitted: 'Djelimično importovano',
  Committed: 'Importovano',
  Failed: 'Neuspjelo',
  Cancelled: 'Otkazano',
};

export const ITEM_STATUS_LABELS: Record<VehicleImportItemStatus, string> = {
  Discovered: 'Pronađeno',
  Extracted: 'Izvučeno',
  Edited: 'Izmijenjeno',
  Rejected: 'Odbačeno',
  Committed: 'Importovano',
  Failed: 'Neuspjelo',
};

export interface ImportJobDto {
  id: string;
  sourceUrl: string;
  status: VehicleImportJobStatus;
  estimatedCost: number | null;
  estimatedItemCount: number | null;
  failureReason: string | null;
  createdAtUtc: string;
  completedAtUtc: string | null;
  totalItems: number;
  extractedItems: number;
  committedItems: number;
  rejectedItems: number;
  failedItems: number;
}

export interface ImportItemDto {
  id: string;
  sourceUrl: string;
  status: VehicleImportItemStatus;
  effectiveJson: string | null;
  createdVehicleId: string | null;
  failureReason: string | null;
  extractionAttempts: number;
  extractedAtUtc: string | null;
  committedAtUtc: string | null;
}

export interface VehicleExtractDto {
  brand: string | null;
  model: string | null;
  year: number | null;
  licensePlate: string | null;
  vin: string | null;
  color: string | null;
  currentMileage: number | null;
  fuel: string | null;
  gear: string | null;
  powerKw: number | null;
  seats: number | null;
  imageUrls: string[];
}

export interface StartImportDiscoveryRequest {
  sourceUrl: string;
}

export interface StartImportDiscoveryResponse {
  jobId: string;
  pageType: string;
  estimatedItemCount: number;
  estimatedCost: number;
}

export interface CommitImportRequest {
  selectedItemIds: string[];
}

export interface CommitImportResponse {
  committedCount: number;
  failedCount: number;
  rejectedCount: number;
  finalStatus: string;
}

export const FUEL_OPTIONS: { value: string; label: string }[] = [
  { value: 'Petrol', label: 'Benzin' },
  { value: 'Diesel', label: 'Dizel' },
  { value: 'Hybrid', label: 'Hibrid' },
  { value: 'Electric', label: 'Električni' },
];

export const GEAR_OPTIONS: { value: string; label: string }[] = [
  { value: 'Manual', label: 'Manual' },
  { value: 'Automatic', label: 'Automatik' },
  { value: 'DSG', label: 'DSG' },
];

export function jobStatusVariant(status: VehicleImportJobStatus): 'success' | 'warning' | 'danger' | 'info' | 'default' {
  switch (status) {
    case 'Committed':
      return 'success';
    case 'PartiallyCommitted':
      return 'info';
    case 'Extracting':
    case 'AwaitingConfirmation':
      return 'warning';
    case 'ReadyForReview':
      return 'info';
    case 'Failed':
      return 'danger';
    case 'Cancelled':
    default:
      return 'default';
  }
}

export function itemStatusVariant(status: VehicleImportItemStatus): 'success' | 'warning' | 'danger' | 'info' | 'default' {
  switch (status) {
    case 'Committed':
      return 'success';
    case 'Extracted':
    case 'Edited':
      return 'info';
    case 'Discovered':
      return 'warning';
    case 'Rejected':
      return 'default';
    case 'Failed':
      return 'danger';
    default:
      return 'default';
  }
}
