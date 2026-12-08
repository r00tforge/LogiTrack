import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import {
  CUSTOMER_TYPE_META,
  Customer,
  DRIVER_STATUS_META,
  Driver,
  Hub,
  SERVICE_META,
  SHIPMENT_STATUS_META,
  ShipmentPayload,
  ShipmentView,
} from '../../core/models';
import { CustomerService } from '../../core/services/customer.service';
import { ApiService, PincodeInfo, errorMessage } from '../../core/services/api.service';
import { DriverService } from '../../core/services/driver.service';
import { HubService } from '../../core/services/hub.service';
import { ShipmentService as ShipmentDataService } from '../../core/services/shipment.service';
import { ToastService } from '../../core/services/toast.service';
import { addDays, formatDate, initials, toISODate } from '../../core/utils/format';
import { FormFieldComponent } from '../../shared/components/form-field.component';
import { AppIconComponent } from '../../shared/components/icon.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

function dateOrderValidator(group: AbstractControl): ValidationErrors | null {
  const created = group.get('createdDate')?.value as string | null;
  const expected = group.get('expectedDeliveryDate')?.value as string | null;
  if (!created || !expected) return null;
  return expected < created ? { dateOrder: true } : null;
}

@Component({
  selector: 'app-shipment-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    PageHeaderComponent,
    FormFieldComponent,
    StatusBadgeComponent,
    AppIconComponent,
  ],
  template: `
    <div class="page-enter">
      <app-page-header
        [eyebrow]="isEdit ? 'Edit record' : 'New registration'"
        [title]="isEdit ? 'Edit shipment' : 'Create shipment'"
        [subtitle]="
          isEdit
            ? 'Update routing, assignment and package details. Status changes belong in tracking events.'
            : 'Register a new shipment, assign a driver and confirm the expected delivery window.'
        "
      >
        <a class="btn btn-secondary" routerLink="/shipments"><app-icon name="arrow-left" [size]="16" />Back to shipments</a>
        <button class="btn btn-primary" type="submit" form="shipmentForm" [disabled]="saving()">
          @if (saving()) {
            <app-icon name="loader" [size]="16" class="spin" />
          } @else {
            <app-icon name="save" [size]="16" />
          }
          {{ saving() ? 'Saving…' : isEdit ? 'Save changes' : 'Create shipment' }}
        </button>
      </app-page-header>

      @if (loading()) {
        <div class="grid split-7-5">
          <div class="card loading-block" style="min-height: 440px"><span class="spinner"></span>Loading shipment form…</div>
          <div class="card loading-block" style="min-height: 320px"><span class="spinner"></span>Loading customer preview…</div>
        </div>
      } @else if (loadError()) {
        <div class="card pad">
          <div class="error-box">
            <span class="e-ico"><app-icon name="triangle-alert" [size]="20" /></span>
            <div class="flex-1">
              <strong>This form could not be loaded</strong>
              <p>{{ loadError() }}</p>
            </div>
            <a class="btn btn-secondary btn-sm" routerLink="/shipments">Back to shipments</a>
          </div>
        </div>
      } @else {
        <div class="grid split-7-5" style="align-items: start">
          <form id="shipmentForm" class="card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="card-head">
              <div>
                <div class="card-title">
                  <app-icon name="package-search" [size]="18" />
                  {{ isEdit ? shipment()?.trackingNumber : 'Shipment registration' }}
                </div>
                <div class="card-sub">Fields marked with * are required. Validation runs as you complete each section.</div>
              </div>
              @if (isEdit && shipment()) {
                <app-status-badge [value]="shipment()!.status" />
              } @else {
                <span class="chip accent"><app-icon name="sparkles" [size]="12" />New record</span>
              }
            </div>

            <div class="card-body">
              <section class="form-section">
                <div class="form-section-head">
                  <span class="form-section-num">1</span>
                  <div>
                    <h3>Customer &amp; service</h3>
                    <p>Choose who is shipping and the service level promised.</p>
                  </div>
                </div>
                <div class="form-grid">
                  <app-field
                    label="Customer"
                    [required]="true"
                    [error]="fieldError('customerId')"
                    hint="The consignor responsible for this shipment."
                  >
                    <select class="select" formControlName="customerId" [class.invalid]="showError('customerId')">
                      <option [ngValue]="null" disabled>Select a customer</option>
                      @for (customer of customers(); track customer.id) {
                        <option [ngValue]="customer.id">{{ customer.name }} — {{ customer.company || 'Individual' }}</option>
                      }
                    </select>
                  </app-field>

                  <app-field label="Service level" [required]="true" [error]="fieldError('service')">
                    <select class="select" formControlName="service">
                      @for (service of services; track service) {
                        <option [value]="service">{{ serviceMeta[service].label }}</option>
                      }
                    </select>
                  </app-field>

                  <app-field
                    label="Tracking number"
                    [error]="fieldError('trackingNumber')"
                    hint="Leave blank to generate the next LTK number automatically."
                  >
                    <input class="input mono" type="text" formControlName="trackingNumber" placeholder="TRK1003 (optional)" autocomplete="off" />
                  </app-field>

                  <app-field label="Pieces" [required]="true" [error]="fieldError('pieces')" hint="Number of physical parcels in this shipment.">
                    <input class="input" type="number" min="1" max="999" formControlName="pieces" />
                  </app-field>
                </div>
              </section>

              <section class="form-section">
                <div class="form-section-head">
                  <span class="form-section-num">2</span>
                  <div>
                    <h3>Route &amp; assignment</h3>
                    <p>Set the origin hub, destination and the driver responsible for movement.</p>
                  </div>
                </div>
                <div class="form-grid">
                  <app-field label="Origin hub" [required]="true" [error]="fieldError('originHubId')">
                    <select class="select" formControlName="originHubId">
                      <option [ngValue]="null" disabled>Select an origin hub</option>
                      @for (hub of hubs(); track hub.id) {
                        <option [ngValue]="hub.id">{{ hub.name }} — {{ hub.city }}</option>
                      }
                    </select>
                  </app-field>

                  <app-field label="Assigned driver" [error]="fieldError('driverId')" hint="Optional at registration. Can be assigned later.">
                    <select class="select" formControlName="driverId">
                      <option [ngValue]="null">Unassigned</option>
                      @for (driver of drivers(); track driver.id) {
                        <option [ngValue]="driver.id">
                          {{ driver.name }} — {{ driverStatusLabel(driver.availability) }}
                        </option>
                      }
                    </select>
                  </app-field>

                  <app-field
                    label="Destination PIN code"
                    [error]="pinError()"
                    hint="Optional. Enter a 6-digit Indian PIN code to auto-fill the city (India Post API)."
                  >
                    <div class="input-group">
                      <app-icon name="map-pin" [size]="16" />
                      <input
                        class="input"
                        type="text"
                        inputmode="numeric"
                        maxlength="6"
                        placeholder="e.g. 400013"
                        autocomplete="off"
                        [value]="pin()"
                        (input)="onPinInput($any($event.target).value)"
                      />
                    </div>
                    @if (pinLoading()) {
                      <span class="xs muted">Looking up PIN code…</span>
                    }
                    @if (pinInfo(); as info) {
                      <span class="xs" style="color: #15803d">
                        ✓ {{ info.city }}, {{ info.state }} · {{ info.postOffices.length }} post office(s), e.g. {{ info.postOffices[0] }}
                      </span>
                    }
                  </app-field>

                  <app-field label="Destination city" [required]="true" [error]="fieldError('destinationCity')">
                    <input class="input" type="text" formControlName="destinationCity" placeholder="e.g. Mumbai" autocomplete="off" />
                  </app-field>

                  <app-field
                    label="Destination address"
                    [required]="true"
                    [spanTwo]="true"
                    [error]="fieldError('destinationAddress')"
                    hint="Include building, street, area and postal code."
                  >
                    <input
                      class="input"
                      type="text"
                      formControlName="destinationAddress"
                      placeholder="Level 4, Meridian House, Lower Parel, Mumbai 400013"
                      autocomplete="off"
                    />
                  </app-field>
                </div>
              </section>

              <section class="form-section">
                <div class="form-section-head">
                  <span class="form-section-num">3</span>
                  <div>
                    <h3>Package &amp; schedule</h3>
                    <p>Weight, registration date and the promised delivery window.</p>
                  </div>
                </div>
                <div class="form-grid">
                  <app-field label="Weight (kg)" [required]="true" [error]="fieldError('weight')" hint="Between 0.1 kg and 5,000 kg.">
                    <div class="input-group">
                      <app-icon name="weight" [size]="16" />
                      <input class="input" type="number" min="0.1" max="5000" step="0.1" formControlName="weight" placeholder="0.0" />
                      <span class="suffix">kg</span>
                    </div>
                  </app-field>

                  <app-field label="Registered on" [required]="true" [error]="fieldError('createdDate')">
                    <input class="input" type="date" formControlName="createdDate" />
                  </app-field>

                  <app-field
                    label="Expected delivery"
                    [required]="true"
                    [error]="fieldError('expectedDeliveryDate') || (showDateOrderError() ? 'Expected delivery cannot be earlier than the registration date.' : '')"
                    hint="Cannot be earlier than the registration date."
                  >
                    <input class="input" type="date" formControlName="expectedDeliveryDate" [attr.min]="form.get('createdDate')?.value || null" />
                  </app-field>

                  <app-field label="Handling notes" [error]="fieldError('notes')" hint="Optional. Max 500 characters." [spanTwo]="true">
                    <textarea
                      class="textarea"
                      formControlName="notes"
                      rows="3"
                      maxlength="500"
                      placeholder="Fragile, signature required, call before arrival…"
                    ></textarea>
                  </app-field>
                </div>

                @if (form.hasError('dateOrder') && (form.get('expectedDeliveryDate')?.touched || submitted())) {
                  <div class="notice tone-red mt-3">
                    <app-icon name="circle-alert" [size]="15" />
                    <span>Expected delivery cannot be earlier than the registration date.</span>
                  </div>
                }
              </section>
            </div>

            <div class="toolbar" style="border-top: 1px solid var(--line); border-bottom: 0; justify-content: flex-end; border-radius: 0 0 16px 16px">
              <a class="btn btn-ghost" routerLink="/shipments">Cancel</a>
              <button class="btn btn-primary" type="submit" [disabled]="saving()">
                @if (saving()) {
                  <app-icon name="loader" [size]="15" class="spin" />
                } @else {
                  <app-icon name="save" [size]="15" />
                }
                {{ saving() ? 'Saving…' : isEdit ? 'Save changes' : 'Create shipment' }}
              </button>
            </div>
          </form>

          <div style="display: flex; flex-direction: column; gap: 18px; position: sticky; top: 90px">
            <div class="card">
              <div class="card-head">
                <div>
                  <div class="card-title"><app-icon name="user-round" [size]="17" />Customer preview</div>
                  <div class="card-sub">Confirms the consignor linked to this shipment.</div>
                </div>
              </div>
              <div class="card-body">
                @if (selectedCustomer(); as customer) {
                  <div class="profile-card">
                    <span class="avatar xl">{{ initials(customer.name) }}</span>
                    <span>
                      <strong>{{ customer.name }}</strong>
                      <span>{{ customer.company || 'Individual customer' }}</span>
                    </span>
                  </div>
                  <div class="detail-list mt-4">
                    <div class="detail-row">
                      <span class="dl">Type</span>
                      <span class="dv"><app-status-badge [value]="customer.type" kind="customer" /></span>
                    </div>
                    <div class="detail-row"><span class="dl">Customer code</span><span class="dv mono">{{ customer.code }}</span></div>
                    <div class="detail-row"><span class="dl">Phone</span><span class="dv">{{ customer.phone }}</span></div>
                    <div class="detail-row"><span class="dl">Email</span><span class="dv">{{ customer.email }}</span></div>
                    <div class="detail-row"><span class="dl">City</span><span class="dv">{{ customer.city || '—' }}</span></div>
                  </div>
                } @else {
                  <div class="empty compact" style="padding: 26px 10px">
                    <app-icon name="users" [size]="28" />
                    <h3>No customer selected</h3>
                    <p>Choose a customer in section 1 to preview their contact details here.</p>
                  </div>
                }
              </div>
            </div>

            <div class="card">
              <div class="card-head">
                <div>
                  <div class="card-title"><app-icon name="route" [size]="17" />Shipment summary</div>
                  <div class="card-sub">Updates live as you edit the form.</div>
                </div>
              </div>
              <div class="card-body">
                <div class="detail-list">
                  <div class="detail-row"><span class="dl">Route</span><span class="dv">{{ selectedHub()?.city || 'Origin' }} → {{ formValue().destinationCity || 'Destination' }}</span></div>
                  <div class="detail-row"><span class="dl">Service</span><span class="dv">{{ serviceLabel() }}</span></div>
                  <div class="detail-row"><span class="dl">Driver</span><span class="dv">{{ selectedDriver()?.name || 'Unassigned' }}</span></div>
                  <div class="detail-row"><span class="dl">Weight</span><span class="dv">{{ formValue().weight || 0 }} kg</span></div>
                  <div class="detail-row"><span class="dl">Pieces</span><span class="dv">{{ formValue().pieces || 0 }}</span></div>
                  <div class="detail-row"><span class="dl">Registered</span><span class="dv">{{ formatDate(formValue().createdDate) }}</span></div>
                  <div class="detail-row"><span class="dl">Expected</span><span class="dv">{{ formatDate(formValue().expectedDeliveryDate) }}</span></div>
                </div>
                @if (selectedDriver(); as driver) {
                  <div class="notice tone-indigo mt-3">
                    <app-icon name="info" [size]="15" />
                    <span>{{ driver.name }} is currently {{ driverStatusLabel(driver.availability).toLowerCase() }}. Dispatch can reassign the driver at any time.</span>
                  </div>
                }
              </div>
            </div>

            <div class="card insight-card">
              <div class="card-body">
                <div class="card-title"><app-icon name="shield-check" [size]="17" />Data quality</div>
                <div class="insight-row mt-3">
                  <span class="i-ico tone-green"><app-icon name="check" [size]="15" /></span>
                  <div>
                    <strong>Validated fields</strong>
                    <p>Required fields, numeric weight and the delivery window are checked before saving.</p>
                  </div>
                </div>
                <div class="insight-row">
                  <span class="i-ico tone-indigo"><app-icon name="history" [size]="15" /></span>
                  <div>
                    <strong>Status via events</strong>
                    <p>New shipments start as Registered. Record a tracking event to move them through the network.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [':host { display: block; } form.card { overflow: hidden; } .input.invalid { border-color: #f87171; }'],
})
export class ShipmentFormPage {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly customerService = inject(CustomerService);
  private readonly hubService = inject(HubService);
  private readonly driverService = inject(DriverService);
  private readonly shipmentService = inject(ShipmentDataService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(ApiService);

  // Additional feature: PIN code auto-fill (Spring Boot -> India Post API).
  readonly pin = signal('');
  readonly pinInfo = signal<PincodeInfo | null>(null);
  readonly pinLoading = signal(false);
  readonly pinError = signal('');

  readonly services = ['EXPRESS', 'STANDARD', 'FREIGHT'] as const;
  readonly serviceMeta = SERVICE_META;
  readonly statusMeta = SHIPMENT_STATUS_META;

  readonly isEdit = !!this.route.snapshot.paramMap.get('id');
  private readonly shipmentId = Number(this.route.snapshot.paramMap.get('id'));

  readonly customers = signal<Customer[]>([]);
  readonly hubs = signal<Hub[]>([]);
  readonly drivers = signal<Driver[]>([]);
  readonly shipment = signal<ShipmentView | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly saving = signal(false);
  readonly submitted = signal(false);

  readonly form = this.fb.group(
    {
      trackingNumber: ['', [Validators.maxLength(24)]],
      customerId: [null as number | null, [Validators.required]],
      originHubId: [null as number | null, [Validators.required]],
      driverId: [null as number | null],
      destinationAddress: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(220)]],
      destinationCity: ['', [Validators.required, Validators.maxLength(80)]],
      createdDate: [toISODate(new Date()), [Validators.required]],
      expectedDeliveryDate: [toISODate(addDays(new Date(), 3)), [Validators.required]],
      service: ['STANDARD' as 'EXPRESS' | 'STANDARD' | 'FREIGHT', [Validators.required]],
      weight: [null as number | null, [Validators.required, Validators.min(0.1), Validators.max(5000)]],
      pieces: [1, [Validators.required, Validators.min(1), Validators.max(999)]],
      notes: ['', [Validators.maxLength(500)]],
    },
    { validators: dateOrderValidator },
  );

  readonly formValue = signal(this.form.getRawValue());

  onPinInput(raw: string): void {
    const pin = (raw ?? '').replace(/\D/g, '').slice(0, 6);
    this.pin.set(pin);
    this.pinInfo.set(null);
    this.pinError.set('');
    if (pin.length < 6) return;
    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      this.pinError.set('PIN code must be 6 digits and cannot start with 0.');
      return;
    }
    this.pinLoading.set(true);
    this.api
      .pincode(pin)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (info) => {
          this.pinLoading.set(false);
          if (this.pin() !== pin) return;
          this.pinInfo.set(info);
          this.form.controls.destinationCity.setValue(info.city);
          this.form.controls.destinationCity.markAsDirty();
          const address = this.form.controls.destinationAddress.value ?? '';
          if (address && !address.includes(pin)) {
            this.form.controls.destinationAddress.setValue(`${address.trim()} ${pin}`.slice(0, 220));
          }
        },
        error: (err) => {
          this.pinLoading.set(false);
          this.pinError.set(errorMessage(err));
        },
      });
  }

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.formValue.set(this.form.getRawValue());
    });

    const shipment$ = this.isEdit ? this.shipmentService.getShipmentView(this.shipmentId) : of(null);
    forkJoin({
      customers: this.customerService.list(),
      hubs: this.hubService.list(),
      drivers: this.driverService.list(),
      shipment: shipment$,
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ customers, hubs, drivers, shipment }) => {
          this.customers.set(customers);
          this.hubs.set(hubs);
          this.drivers.set(drivers);
          if (shipment) {
            this.shipment.set(shipment);
            this.form.patchValue({
              trackingNumber: shipment.trackingNumber,
              customerId: shipment.customerId,
              originHubId: shipment.originHubId,
              driverId: shipment.driverId,
              destinationAddress: shipment.destinationAddress,
              destinationCity: shipment.destinationCity,
              createdDate: shipment.createdDate,
              expectedDeliveryDate: shipment.expectedDeliveryDate,
              service: shipment.service,
              weight: shipment.weight,
              pieces: shipment.pieces,
              notes: shipment.notes ?? '',
            });
            this.formValue.set(this.form.getRawValue());
          }
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.loadError.set(errorMessage(error));
          this.loading.set(false);
        },
      });
  }

  selectedCustomer(): Customer | undefined {
    const id = Number(this.formValue().customerId);
    return this.customers().find((customer) => customer.id === id);
  }

  selectedHub(): Hub | undefined {
    const id = Number(this.formValue().originHubId);
    return this.hubs().find((hub) => hub.id === id);
  }

  selectedDriver(): Driver | undefined {
    const id = Number(this.formValue().driverId);
    return this.drivers().find((driver) => driver.id === id);
  }

  serviceLabel(): string {
    const service = this.formValue().service;
    return service ? SERVICE_META[service].label : 'Not selected';
  }

  showError(name: string): boolean {
    const control = this.form.get(name);
    return !!control && control.invalid && (control.touched || this.submitted());
  }

  fieldError(name: string): string {
    const control = this.form.get(name);
    if (!control) return '';
    const shouldShow = control.touched || this.submitted();
    if (!shouldShow) return '';
    if (control.errors?.['required']) return 'This field is required.';
    if (control.errors?.['minlength']) {
      return `Enter at least ${control.errors['minlength'].requiredLength} characters.`;
    }
    if (control.errors?.['maxlength']) {
      return `Keep this under ${control.errors['maxlength'].requiredLength} characters.`;
    }
    if (control.errors?.['min']) return `Enter a value of at least ${control.errors['min'].min}.`;
    if (control.errors?.['max']) return `Enter a value no higher than ${control.errors['max'].max}.`;
    if (name === 'expectedDeliveryDate' && this.form.hasError('dateOrder')) {
      return 'Expected delivery must be on or after the registration date.';
    }
    return '';
  }

  driverStatusLabel(value: string): string {
    return DRIVER_STATUS_META[value as keyof typeof DRIVER_STATUS_META]?.label ?? value;
  }

  initials(name: string): string {
    return initials(name);
  }

  formatDate(value: string | null | undefined): string {
    return formatDate(value);
  }

  customerTypeLabel(value: string): string {
    return CUSTOMER_TYPE_META[value as keyof typeof CUSTOMER_TYPE_META]?.label ?? value;
  }

  showDateOrderError(): boolean {
    const control = this.form.get('expectedDeliveryDate');
    return !!control && (control.touched || this.submitted()) && this.form.hasError('dateOrder');
  }

  submit(): void {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.toast.warning('Check the highlighted fields', 'A required value or date range needs your attention.');
      const firstInvalid = document.querySelector('.field.has-error .input, .field.has-error .select, .field.has-error .textarea');
      firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    this.saving.set(true);
    const value = this.form.getRawValue();
    const payload: ShipmentPayload = {
      trackingNumber: value.trackingNumber?.trim() || undefined,
      customerId: Number(value.customerId),
      originHubId: Number(value.originHubId),
      driverId: value.driverId ? Number(value.driverId) : null,
      destinationAddress: (value.destinationAddress ?? '').trim(),
      destinationCity: (value.destinationCity ?? '').trim(),
      createdDate: value.createdDate ?? '',
      expectedDeliveryDate: value.expectedDeliveryDate ?? '',
      weight: Number(value.weight),
      service: value.service ?? 'STANDARD',
      pieces: Number(value.pieces),
      notes: value.notes?.trim() || undefined,
    };

    const request$ = this.isEdit
      ? this.shipmentService.update(this.shipmentId, payload)
      : this.shipmentService.create(payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (shipment) => {
        this.saving.set(false);
        if (this.isEdit) {
          this.toast.success('Shipment updated', `${shipment.trackingNumber} was saved successfully.`);
        } else {
          this.toast.success('Shipment created', `${shipment.trackingNumber} is now registered and awaiting pickup.`);
        }
        void this.router.navigate(['/shipments']);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.toast.error(
          this.isEdit ? 'Could not update shipment' : 'Could not create shipment',
          errorMessage(error),
        );
      },
    });
  }
}
