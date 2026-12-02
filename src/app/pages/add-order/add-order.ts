import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { OrderLineRecord, OrderRecord, Orders as OrdersService } from '../../core/orders';

const descriptionOrModelLinkRequired: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const description = String(control.get('description')?.value ?? '').trim();
  const orderLines = control.get('orderLines');
  const hasModelLink = orderLines instanceof FormArray && orderLines.controls.some(
    (line) => String(line.get('modelUrl')?.value ?? '').trim().length > 0,
  );

  return description || hasModelLink ? null : { descriptionOrModelLinkRequired: true };
};

@Component({
  selector: 'app-add-order',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './add-order.html',
  styleUrl: './add-order.css',
})
export class AddOrder implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly ordersService = inject(OrdersService);
  private readonly router = inject(Router);
  errorMessage = '';
  isSaving = false;

  readonly orderForm = this.fb.nonNullable.group({
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    phone: ['', [Validators.required]],
    address: ['', Validators.required],
    description: [''],
    price: [0, [Validators.required, Validators.min(0)]],
    orderDate: [this.todayString(), Validators.required],
    orderLines: this.fb.array([this.createOrderLine()]),
    status: ['Pending', Validators.required],
  }, { validators: descriptionOrModelLinkRequired });

  get orderLines() {
    return this.orderForm.controls.orderLines;
  }

  ngOnInit(): void {
    this.ordersService.loadOrders().subscribe({
      error: () => this.errorMessage = 'Could not load orders from the database. Check that the backend is running.',
    });
  }

  get recentOrders(): OrderRecord[] {
    return this.ordersService.getOrders().slice(0, 4);
  }

  statusClass(status: string): string {
    return `status--${status.toLowerCase().replace(/\s+/g, '-')}`;
  }

  addOrderLine(): void {
    this.orderLines.push(this.createOrderLine());
  }

  removeOrderLine(index: number): void {
    if (this.orderLines.length > 1) this.orderLines.removeAt(index);
  }

  submitOrder(): void {
    if (this.orderForm.invalid) {
      this.orderForm.markAllAsTouched();
      return;
    }

    const value = this.orderForm.getRawValue();
    const orderItems: OrderLineRecord[] = value.orderLines
      .map((line) => ({
        modelUrl: line.modelUrl.trim(),
        quantity: Number(line.quantity),
      }))
      .filter((line) => line.modelUrl.length > 0);
    const newOrder: OrderRecord = {
      orderId: '',
      firstName: value.firstName,
      lastName: value.lastName,
      phone: value.phone,
      address: value.address,
      description: value.description.trim(),
      price: value.price,
      orderDate: value.orderDate,
      orderLink: orderItems[0]?.modelUrl ?? '',
      orderItems,
      status: 'Pending',
    };

    this.errorMessage = '';
    this.isSaving = true;
    this.ordersService.addOrder(newOrder).subscribe({
      next: () => this.router.navigate(['/orders']),
      error: () => {
        this.errorMessage = 'The order was not saved. Check the form and backend, then try again.';
        this.isSaving = false;
      },
    });
  }

  private todayString(): string {
    return new Date().toISOString().split('T')[0];
  }

  private createOrderLine() {
    return this.fb.nonNullable.group({
      modelUrl: ['', [Validators.pattern(/^https?:\/\/\S+$/i)]],
      quantity: [1, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]],
    });
  }
}
