import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Driver, DriverAvailability, DriverPayload } from '../models';
import { mockResult } from '../utils/mock-observable';
import { normalizeDriver, toDriverPayload } from '../utils/view-mappers';
import { ApiService } from './api.service';
import { MockDbService } from './mock-db.service';

@Injectable({ providedIn: 'root' })
export class DriverService {
  private readonly api = inject(ApiService);
  private readonly mock = inject(MockDbService);
  private readonly useMock = environment.useMockApi;

  list(search = '', availability: DriverAvailability | '' = ''): Observable<Driver[]> {
    if (this.useMock) {
      return mockResult(() => {
        const q = search.trim().toLowerCase();
        return this.mock
          .getDrivers()
          .filter(
            (driver) =>
              (!availability || driver.availability === availability) &&
              (!q ||
                [driver.code, driver.name, driver.phone, driver.licenseNumber].join(' ').toLowerCase().includes(q)),
          )
          .sort((a, b) => a.name.localeCompare(b.name));
      });
    }
    return this.api.list<any>('drivers').pipe(
      map((drivers) =>
        drivers
          .map(normalizeDriver)
          .filter(
            (driver) =>
              (!availability || driver.availability === availability) &&
              (!search.trim() ||
                [driver.code, driver.name, driver.phone, driver.licenseNumber]
                  .join(' ')
                  .toLowerCase()
                  .includes(search.trim().toLowerCase())),
          )
          .sort((a, b) => a.name.localeCompare(b.name)),
      ),
    );
  }

  get(id: number): Observable<Driver> {
    if (this.useMock) {
      return mockResult(() => {
        const driver = this.mock.getDrivers().find((item) => item.id === id);
        if (!driver) throw new Error('Driver not found.');
        return driver;
      });
    }
    return this.api.get<any>('drivers', id).pipe(map(normalizeDriver));
  }

  create(payload: DriverPayload): Observable<Driver> {
    if (this.useMock) return mockResult(() => this.mock.createDriver(payload));
    return this.api.create<any>('drivers', toDriverPayload(payload)).pipe(map(normalizeDriver));
  }

  update(id: number, payload: DriverPayload): Observable<Driver> {
    if (this.useMock) return mockResult(() => this.mock.updateDriver(id, payload));
    return this.api.update<any>('drivers', id, toDriverPayload(payload)).pipe(map(normalizeDriver));
  }

  delete(id: number): Observable<void> {
    if (this.useMock) {
      return mockResult(() => {
        this.mock.deleteDriver(id);
      });
    }
    return this.api.remove('drivers', id);
  }
}
