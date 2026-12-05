import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Customer, CustomerPayload } from '../models';
import { mockResult } from '../utils/mock-observable';
import { normalizeCustomer, toCustomerPayload } from '../utils/view-mappers';
import { ApiService } from './api.service';
import { MockDbService } from './mock-db.service';

@Injectable({ providedIn: 'root' })
export class CustomerService {
  private readonly api = inject(ApiService);
  private readonly mock = inject(MockDbService);
  private readonly useMock = environment.useMockApi;

  list(search = ''): Observable<Customer[]> {
    if (this.useMock) {
      return mockResult(() => {
        const q = search.trim().toLowerCase();
        return this.mock
          .getCustomers()
          .filter(
            (customer) =>
              !q ||
              [customer.code, customer.name, customer.company ?? '', customer.phone, customer.email, customer.city ?? '']
                .join(' ')
                .toLowerCase()
                .includes(q),
          )
          .sort((a, b) => a.name.localeCompare(b.name));
      });
    }
    return this.api.list<any>('customers').pipe(
      map((customers) =>
        customers
          .map(normalizeCustomer)
          .filter((customer) =>
            !search.trim()
              ? true
              : [customer.code, customer.name, customer.company ?? '', customer.phone, customer.email, customer.city ?? '']
                  .join(' ')
                  .toLowerCase()
                  .includes(search.trim().toLowerCase()),
          )
          .sort((a, b) => a.name.localeCompare(b.name)),
      ),
    );
  }

  get(id: number): Observable<Customer> {
    if (this.useMock) {
      return mockResult(() => {
        const customer = this.mock.getCustomers().find((item) => item.id === id);
        if (!customer) throw new Error('Customer not found.');
        return customer;
      });
    }
    return this.api.get<any>('customers', id).pipe(map(normalizeCustomer));
  }

  create(payload: CustomerPayload): Observable<Customer> {
    if (this.useMock) return mockResult(() => this.mock.createCustomer(payload));
    return this.api.create<any>('customers', toCustomerPayload(payload)).pipe(map(normalizeCustomer));
  }

  update(id: number, payload: CustomerPayload): Observable<Customer> {
    if (this.useMock) return mockResult(() => this.mock.updateCustomer(id, payload));
    return this.api.update<any>('customers', id, toCustomerPayload(payload)).pipe(map(normalizeCustomer));
  }

  delete(id: number): Observable<void> {
    if (this.useMock) {
      return mockResult(() => {
        this.mock.deleteCustomer(id);
      });
    }
    return this.api.remove('customers', id);
  }
}
