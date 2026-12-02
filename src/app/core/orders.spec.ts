import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from './api';
import { Orders } from './orders';

describe('Orders', () => {
  let service: Orders;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(Orders);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should omit empty model rows for description-only orders', () => {
    service.addOrder({
      orderId: '',
      firstName: 'Ada',
      lastName: 'Lovelace',
      phone: '',
      address: '',
      description: 'Custom 3D print',
      price: 15,
      orderDate: '2026-12-02',
      orderLink: '',
      orderItems: [{ modelUrl: '', quantity: 1 }],
      status: 'Pending',
    }).subscribe();

    const request = httpTesting.expectOne(`${API_URL}/orders`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body.orderLink).toBeNull();
    expect(request.request.body.items).toEqual([]);

    request.flush({
      id: 1,
      orderId: 'ORD-1001',
      name: 'Ada',
      lastName: 'Lovelace',
      phone: '',
      address: '',
      description: 'Custom 3D print',
      price: 15,
      orderDate: '2026-12-02',
      orderLink: null,
      items: [],
      status: 'PENDING',
    });
  });
});
