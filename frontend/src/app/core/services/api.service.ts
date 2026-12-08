import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DashboardStats, Shipment, TrackingEvent } from '../models';

export interface PincodeInfo {
  pincode: string;
  city: string;
  state: string;
  postOffices: string[];
  source: string;
}

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

/**
 * Thin infrastructure layer for the future Spring Boot API.
 * Domain services decide whether to use this layer or the in-memory mock store.
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl.replace(/\/$/, '');

  list<T>(resource: string, params: QueryParams = {}): Observable<T[]> {
    return this.http.get<T[]>(`${this.baseUrl}/${resource}`, { params: this.toParams(params) });
  }

  get<T>(resource: string, id: number | string): Observable<T> {
    return this.http.get<T>(`${this.baseUrl}/${resource}/${id}`);
  }

  create<T>(resource: string, body: unknown): Observable<T> {
    return this.http.post<T>(`${this.baseUrl}/${resource}`, body);
  }

  update<T>(resource: string, id: number | string, body: unknown): Observable<T> {
    return this.http.put<T>(`${this.baseUrl}/${resource}/${id}`, body);
  }

  remove(resource: string, id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${resource}/${id}`);
  }

  dashboard(): Observable<DashboardStats> {
    return this.http.get<DashboardStats>(`${this.baseUrl}/shipments/dashboard`);
  }

  timeline(trackingNumber: string): Observable<{ shipment: Shipment; events: TrackingEvent[] }> {
    return this.http.get<{ shipment: Shipment; events: TrackingEvent[] }>(
      `${this.baseUrl}/shipments/${encodeURIComponent(trackingNumber)}/timeline`,
    );
  }

  /** Additional feature: PIN code lookup through the backend (India Post API). */
  pincode(pin: string): Observable<PincodeInfo> {
    return this.http.get<PincodeInfo>(`${this.baseUrl}/pincode/${encodeURIComponent(pin)}`);
  }

  private toParams(params: QueryParams): HttpParams {
    let result = new HttpParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== null && value !== undefined && value !== '') {
        result = result.set(key, String(value));
      }
    }
    return result;
  }
}

export function errorMessage(error: unknown): string {
  const e = error as {
    status?: number;
    error?: { message?: string; errors?: Record<string, string> } | string;
    message?: string;
  };
  if (e?.status === 0) return 'Cannot reach the API. Check that the Spring Boot service is running.';
  if (e?.error && typeof e.error === 'object') {
    const details = e.error.errors ? Object.values(e.error.errors).join(' ') : '';
    return details || e.error.message || 'The request could not be completed.';
  }
  if (typeof e?.error === 'string' && e.error.trim()) return e.error;
  return e?.message || 'Something went wrong. Please try again.';
}
