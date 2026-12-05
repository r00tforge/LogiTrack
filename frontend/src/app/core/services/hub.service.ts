import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Hub, HubPayload } from '../models';
import { mockResult } from '../utils/mock-observable';
import { normalizeHub, toHubPayload } from '../utils/view-mappers';
import { ApiService } from './api.service';
import { MockDbService } from './mock-db.service';

@Injectable({ providedIn: 'root' })
export class HubService {
  private readonly api = inject(ApiService);
  private readonly mock = inject(MockDbService);
  private readonly useMock = environment.useMockApi;

  list(search = '', city = ''): Observable<Hub[]> {
    if (this.useMock) {
      return mockResult(() => {
        const q = search.trim().toLowerCase();
        return this.mock
          .getHubs()
          .filter(
            (hub) =>
              (!city || hub.city === city) &&
              (!q || [hub.code, hub.name, hub.city, hub.address, hub.contactNumber].join(' ').toLowerCase().includes(q)),
          )
          .sort((a, b) => a.name.localeCompare(b.name));
      });
    }
    return this.api.list<any>('hubs').pipe(
      map((hubs) =>
        hubs
          .map(normalizeHub)
          .filter(
            (hub) =>
              (!city || hub.city === city) &&
              (!search.trim() ||
                [hub.code, hub.name, hub.city, hub.address, hub.contactNumber]
                  .join(' ')
                  .toLowerCase()
                  .includes(search.trim().toLowerCase())),
          )
          .sort((a, b) => a.name.localeCompare(b.name)),
      ),
    );
  }

  get(id: number): Observable<Hub> {
    if (this.useMock) {
      return mockResult(() => {
        const hub = this.mock.getHubs().find((item) => item.id === id);
        if (!hub) throw new Error('Hub not found.');
        return hub;
      });
    }
    return this.api.get<any>('hubs', id).pipe(map(normalizeHub));
  }

  create(payload: HubPayload): Observable<Hub> {
    if (this.useMock) return mockResult(() => this.mock.createHub(payload));
    return this.api.create<any>('hubs', toHubPayload(payload)).pipe(map(normalizeHub));
  }

  update(id: number, payload: HubPayload): Observable<Hub> {
    if (this.useMock) return mockResult(() => this.mock.updateHub(id, payload));
    return this.api.update<any>('hubs', id, toHubPayload(payload)).pipe(map(normalizeHub));
  }

  delete(id: number): Observable<void> {
    if (this.useMock) {
      return mockResult(() => {
        this.mock.deleteHub(id);
      });
    }
    return this.api.remove('hubs', id);
  }
}
