import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { API_ENDPOINTS } from '../../../core/constants/api-endpoints';
import { PagedResult } from '../../../core/models/paged-result.model';
import {
  CommitImportRequest,
  CommitImportResponse,
  ImportItemDto,
  ImportJobDto,
  StartImportDiscoveryRequest,
  StartImportDiscoveryResponse,
  VehicleExtractDto,
} from '../models/vehicle-import.model';

@Injectable({ providedIn: 'root' })
export class VehicleImportService {
  private readonly api = inject(ApiService);

  startDiscovery(request: StartImportDiscoveryRequest): Observable<StartImportDiscoveryResponse> {
    return this.api.post<StartImportDiscoveryResponse>(API_ENDPOINTS.VEHICLE_IMPORTS.BASE, request);
  }

  confirmExtraction(jobId: string): Observable<void> {
    return this.api.post<void>(API_ENDPOINTS.VEHICLE_IMPORTS.CONFIRM(jobId), {});
  }

  cancel(jobId: string): Observable<void> {
    return this.api.post<void>(API_ENDPOINTS.VEHICLE_IMPORTS.CANCEL(jobId), {});
  }

  getJob(jobId: string): Observable<ImportJobDto> {
    return this.api.get<ImportJobDto>(API_ENDPOINTS.VEHICLE_IMPORTS.BY_ID(jobId));
  }

  listJobs(page = 1, pageSize = 20): Observable<PagedResult<ImportJobDto>> {
    return this.api.get<PagedResult<ImportJobDto>>(API_ENDPOINTS.VEHICLE_IMPORTS.BASE, {
      page,
      pageSize,
    });
  }

  listItems(jobId: string): Observable<ImportItemDto[]> {
    return this.api.get<ImportItemDto[]>(API_ENDPOINTS.VEHICLE_IMPORTS.ITEMS(jobId));
  }

  updateItem(jobId: string, itemId: string, payload: VehicleExtractDto): Observable<void> {
    return this.api.put<void>(API_ENDPOINTS.VEHICLE_IMPORTS.ITEM(jobId, itemId), payload);
  }

  rejectItem(jobId: string, itemId: string): Observable<void> {
    return this.api.post<void>(API_ENDPOINTS.VEHICLE_IMPORTS.REJECT_ITEM(jobId, itemId), {});
  }

  commit(jobId: string, request: CommitImportRequest): Observable<CommitImportResponse> {
    return this.api.post<CommitImportResponse>(API_ENDPOINTS.VEHICLE_IMPORTS.COMMIT(jobId), request);
  }
}
