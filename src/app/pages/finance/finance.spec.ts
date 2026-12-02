import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { FinanceEntry, FinanceService, FinanceSummary } from '../../core/finance';
import { OrderRecord, Orders as OrdersService } from '../../core/orders';
import { Finance } from './finance';

describe('Finance', () => {
  let component: Finance;
  let fixture: ComponentFixture<Finance>;
  let financeService: {
    loadEntries: ReturnType<typeof vi.fn>;
    getCachedSummary: ReturnType<typeof vi.fn>;
    getSummary: ReturnType<typeof vi.fn>;
    getGrowth: ReturnType<typeof vi.fn>;
    addEntry: ReturnType<typeof vi.fn>;
    deleteEntry: ReturnType<typeof vi.fn>;
    updateSummary: ReturnType<typeof vi.fn>;
  };
  let ordersService: {
    loadOrders: ReturnType<typeof vi.fn>;
    updateOrderPrice: ReturnType<typeof vi.fn>;
  };

  const startingSummary: FinanceSummary = { income: 0, completedRevenue: 40, expenses: 0, balance: 0 };
  const completedOrder: OrderRecord = {
    id: 7,
    orderId: 'A-7',
    firstName: 'Alex',
    lastName: 'Studio',
    phone: '',
    address: '',
    description: 'Custom print',
    price: 40,
    orderDate: '2025-01-10',
    orderLink: '',
    orderItems: [],
    status: 'Completed',
  };

  beforeEach(async () => {
    financeService = {
      loadEntries: vi.fn(() => of([] as FinanceEntry[])),
      getCachedSummary: vi.fn(() => null),
      getSummary: vi.fn(() => of(startingSummary)),
      getGrowth: vi.fn(() => of([])),
      addEntry: vi.fn((entry: Omit<FinanceEntry, 'id'>) => of({ ...entry, id: 21 })),
      deleteEntry: vi.fn(() => of(undefined)),
      updateSummary: vi.fn((summary: Partial<FinanceSummary>) => of({ ...startingSummary, ...summary })),
    };
    ordersService = {
      loadOrders: vi.fn(() => of([completedOrder])),
      updateOrderPrice: vi.fn((order: OrderRecord) => of(order)),
    };

    await TestBed.configureTestingModule({
      imports: [Finance],
      providers: [
        { provide: FinanceService, useValue: financeService },
        { provide: OrdersService, useValue: ordersService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Finance);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('filters transactions by type and case-insensitive search, resetting pagination', () => {
    component.entries = [
      { id: 1, type: 'INCOME', category: 'Sales', description: 'Printed vase', amount: 40, entryDate: '2025-02-01' },
      { id: 2, type: 'EXPENSE', category: 'Materials', description: 'Blue filament', amount: 12, entryDate: '2025-02-02' },
      { id: 3, type: 'EXPENSE', category: 'Delivery', description: 'Courier fee', amount: 7, entryDate: '2025-02-03' },
    ];
    component.currentPage = 2;

    component.setEntryFilter('EXPENSE');
    component.setSearchQuery('FILAMENT');

    expect(component.currentPage).toBe(1);
    expect(component.filteredEntries.map((entry) => entry.id)).toEqual([2]);
    expect(component.expenseEntryCount).toBe(2);
  });

  it('limits the chart to six months and retains the full history on request', () => {
    const now = new Date();
    const recent = new Date(now.getFullYear(), now.getMonth(), 1);
    const old = new Date(now.getFullYear(), now.getMonth() - 6, 1);
    const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`;
    component.growth = [
      { date: dateKey(old), income: 10, expenses: 0, balance: 10 },
      { date: dateKey(recent), income: 30, expenses: 0, balance: 30 },
    ];

    expect(component.chartData.map((point) => point.date)).toEqual([dateKey(recent)]);

    component.setChartRange('ALL_TIME');
    expect(component.chartData.map((point) => point.date)).toEqual([dateKey(old), dateKey(recent)]);
  });

  it('records a transaction and refreshes the finance timeline', () => {
    component.form.setValue({
      type: 'EXPENSE',
      category: 'Materials',
      description: 'Filament refill',
      amount: 18,
      entryDate: '2025-03-02',
    });

    component.save();

    expect(financeService.addEntry).toHaveBeenCalledWith({
      type: 'EXPENSE',
      category: 'Materials',
      description: 'Filament refill',
      amount: 18,
      entryDate: '2025-03-02',
    });
    expect(component.entries[0].description).toBe('Filament refill');
    expect(component.successMessage).toBe('Expense transaction recorded.');
    expect(component.form.controls.description.value).toBe('');
  });

  it('allows the total income amount to be reconciled', () => {
    component.editSummary('income');
    component.summaryForm.patchValue({ income: 120, expenses: 8 });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#finance-income')).toBeTruthy();

    component.saveSummary();

    expect(financeService.updateSummary).toHaveBeenCalledWith({ income: 120, expenses: 8 });
    expect(component.successMessage).toBe('Finance totals updated.');
  });

  it('restores a completed order price when the editor is cancelled', () => {
    component.editEarned();
    component.completedOrders[0].price = 65;

    component.cancelEarnedEdit();

    expect(component.completedOrders[0].price).toBe(40);
    expect(component.editingEarned).toBe(false);
  });
});
