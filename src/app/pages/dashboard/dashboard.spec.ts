import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FinanceService } from '../../core/finance';
import { InventoryService } from '../../core/inventory';
import { Orders } from '../../core/orders';
import { Dashboard } from './dashboard';

describe('Dashboard', () => {
  let component: Dashboard;
  let fixture: ComponentFixture<Dashboard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideRouter([]),
        { provide: Orders, useValue: { loadOrders: () => of([]), getMonthlyRevenue: () => of(0), getOrders: () => [] } },
        { provide: InventoryService, useValue: { loadItems: () => of([]), getItems: () => [] } },
        { provide: FinanceService, useValue: { getCachedSummary: () => null, getSummary: () => of({ income: 0, completedRevenue: 0, expenses: 0, balance: 0 }) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Dashboard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render the business summary metrics', () => {
    expect(fixture.nativeElement.querySelectorAll('.metric-card')).toHaveLength(4);
    expect(fixture.nativeElement.textContent).toContain('Available balance');
    expect(fixture.nativeElement.textContent).toContain('Tracked supplies');
    expect(fixture.nativeElement.textContent).not.toContain('Money we have');
  });
});
