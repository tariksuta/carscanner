import { inject, Injectable } from '@angular/core';
import { concat, forkJoin, Observable, of, switchMap } from 'rxjs';
import { catchError, last, map, tap } from 'rxjs/operators';
import { ApiService } from '../../../core/services/api.service';
import { API_ENDPOINTS } from '../../../core/constants/api-endpoints';
import { PagedResult, PaginationParams } from '../../../core/models/paged-result.model';
import {
  CreateVehicleRequest,
  CreateVehicleResponse,
  UpdateVehicleRequest,
  UploadVehicleImageResponse,
  Vehicle,
  VehicleDetail,
} from '../models/vehicle.model';

@Injectable({ providedIn: 'root' })
export class VehicleService {
  private readonly api = inject(ApiService);
  private readonly cache = new Map<string, Vehicle>();

  getAll(params?: PaginationParams & { onlyAvailable?: boolean }): Observable<PagedResult<Vehicle>> {
    const queryParams: Record<string, string | number | boolean> = {
      page: params?.page ?? 1,
      pageSize: params?.pageSize ?? 10,
    };
    if (params?.search) queryParams['search'] = params.search;
    if (params?.onlyAvailable) queryParams['onlyAvailable'] = true;
    return this.api.get<PagedResult<Vehicle>>(API_ENDPOINTS.VEHICLES.BASE, queryParams).pipe(
      tap((page) => page.items.forEach((v) => this.cache.set(v.id, v))),
    );
  }

  getById(id: string): Observable<Vehicle> {
    const cached = this.cache.get(id);
    if (cached) return of(cached);
    return this.api.get<Vehicle>(API_ENDPOINTS.VEHICLES.BY_ID(id)).pipe(
      tap((v) => this.cache.set(v.id, v)),
    );
  }

  getByIds(ids: readonly string[]): Observable<Map<string, Vehicle>> {
    const unique = Array.from(new Set(ids.filter((id) => !!id)));
    if (unique.length === 0) return of(new Map<string, Vehicle>());
    const lookups = unique.map((id) =>
      this.getById(id).pipe(catchError(() => of(null as Vehicle | null))),
    );
    return forkJoin(lookups).pipe(
      map((results) => {
        const map = new Map<string, Vehicle>();
        results.forEach((v) => { if (v) map.set(v.id, v); });
        return map;
      }),
    );
  }

  invalidate(id?: string): void {
    if (id) this.cache.delete(id);
    else this.cache.clear();
  }

  getDetail(id: string): Observable<VehicleDetail> {
    return this.api.get<VehicleDetail>(API_ENDPOINTS.VEHICLES.BY_ID(id));
  }

  create(request: CreateVehicleRequest): Observable<CreateVehicleResponse> {
    return this.api.post<CreateVehicleResponse>(API_ENDPOINTS.VEHICLES.BASE, request).pipe(
      tap(() => this.invalidate()),
    );
  }

  update(id: string, request: UpdateVehicleRequest): Observable<void> {
    return this.api.put<void>(API_ENDPOINTS.VEHICLES.BY_ID(id), request).pipe(
      tap(() => this.invalidate(id)),
    );
  }

  uploadImage(vehicleId: string, file: File, isPrimary: boolean): Observable<UploadVehicleImageResponse> {
    const formData = new FormData();
    formData.append('image', file);
    return this.api.upload<UploadVehicleImageResponse>(
      `${API_ENDPOINTS.VEHICLES.IMAGES(vehicleId)}?isPrimary=${isPrimary}`,
      formData,
    ).pipe(tap(() => this.invalidate(vehicleId)));
  }

  deleteImage(vehicleId: string, imageId: string): Observable<void> {
    return this.api.delete<void>(API_ENDPOINTS.VEHICLES.IMAGE(vehicleId, imageId)).pipe(
      tap(() => this.invalidate(vehicleId)),
    );
  }

  setPrimaryImage(vehicleId: string, imageId: string): Observable<void> {
    return this.api.put<void>(API_ENDPOINTS.VEHICLES.SET_PRIMARY(vehicleId, imageId), {}).pipe(
      tap(() => this.invalidate(vehicleId)),
    );
  }

  createWithImages(
    request: CreateVehicleRequest,
    images: { file: File; isPrimary: boolean }[],
  ): Observable<CreateVehicleResponse> {
    return this.create(request).pipe(
      switchMap((response) => {
        if (images.length === 0) return of(response);
        const uploads = images.map((img) => this.uploadImage(response.vehicleId, img.file, img.isPrimary));
        return concat(...uploads).pipe(
          last(),
          switchMap(() => of(response)),
        );
      }),
    );
  }
}
