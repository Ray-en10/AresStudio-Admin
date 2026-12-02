import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin, finalize, timeout } from 'rxjs';
import { FinanceEntry, FinanceGrowthPoint, FinanceService, FinanceSummary } from '../../core/finance';
import { OrderRecord, Orders as OrdersService } from '../../core/orders';

type EntryFilter = 'ALL' | 'INCOME' | 'EXPENSE';
type ChartRange = 'SIX_MONTHS' | 'ALL_TIME';

@Component({
  selector: 'app-finance',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './finance.html',
  styleUrl: './finance.css',
})
export class Finance implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(FinanceService);
  private readonly ordersService = inject(OrdersService);
  private earnedPriceSnapshot = new Map<number, number>();

  entries: FinanceEntry[] = [];
  growth: FinanceGrowthPoint[] = [];
  completedOrders: OrderRecord[] = [];
  summary: FinanceSummary = this.service.getCachedSummary() ?? { income: 0, completedRevenue: 0, expenses: 0, balance: 0 };
  errorMessage = '';
  successMessage = '';
  isSaving = false;
  loadingEntries = true;
  loadingOrders = true;
  loadingSummary = true;
  searchQuery = '';
  entryFilter: EntryFilter = 'ALL';
  chartRange: ChartRange = 'SIX_MONTHS';
  currentPage = 1;
  readonly pageSize = 8;
  readonly todayDate = new Date();
  editingSummary = false;
  editingEarned = false;
  editingSummaryField: 'income' | 'expenses' | 'balance' | null = null;

  readonly form = this.fb.nonNullable.group({
    type: ['INCOME' as 'INCOME' | 'EXPENSE', Validators.required],
    category: ['Sales', Validators.required],
    description: ['', Validators.required],
    amount: [0, [Validators.required, Validators.min(0)]],
    entryDate: [this.today(), Validators.required],
  });

  readonly summaryForm = this.fb.nonNullable.group({
    income: [0, [Validators.required, Validators.min(0)]],
    expenses: [0, [Validators.required, Validators.min(0)]],
    balance: [0, Validators.required],
  });

  ngOnInit(): void {
    this.service.loadEntries().pipe(
      finalize(() => this.loadingEntries = false),
    ).subscribe({
      next: (items) => {
        this.entries = items;
        this.updateExpensesFromEntries();
        this.buildGrowthTimeline();
      },
      error: () => this.errorMessage = 'Could not load finance records.',
    });

    this.ordersService.loadOrders().pipe(
      finalize(() => this.loadingOrders = false),
    ).subscribe({
      next: (orders) => {
        this.completedOrders = orders.filter((order) => order.status === 'Completed');
        this.updateEarnedFromOrders();
        this.buildGrowthTimeline();
      },
      error: () => this.errorMessage = 'Could not load completed orders.',
    });

    this.refreshSummary();
  }

  get filteredEntries(): FinanceEntry[] {
    const query = this.searchQuery.trim().toLocaleLowerCase();
    return this.entries
      .filter((entry) => this.entryFilter === 'ALL' || entry.type === this.entryFilter)
      .filter((entry) => !query || `${entry.description} ${entry.category}`.toLocaleLowerCase().includes(query))
      .sort((first, second) => second.entryDate.localeCompare(first.entryDate) || second.id - first.id);
  }

  get paginatedEntries(): FinanceEntry[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredEntries.slice(start, start + this.pageSize);
  }

  get pageCount(): number {
    return Math.max(1, Math.ceil(this.filteredEntries.length / this.pageSize));
  }

  get incomeEntryCount(): number {
    return this.entries.filter((entry) => entry.type === 'INCOME').length;
  }

  get expenseEntryCount(): number {
    return this.entries.filter((entry) => entry.type === 'EXPENSE').length;
  }

  get chartData(): FinanceGrowthPoint[] {
    let points = this.growth;
    if (this.chartRange === 'SIX_MONTHS') {
      const cutoff = new Date();
      cutoff.setDate(1);
      cutoff.setMonth(cutoff.getMonth() - 5);
      const cutoffDate = this.dateKey(cutoff);
      points = points.filter((point) => point.date >= cutoffDate);
    }

    const maxPoints = 12;
    if (points.length <= maxPoints) return points;
    return Array.from({ length: maxPoints }, (_, index) =>
      points[Math.round(index * (points.length - 1) / (maxPoints - 1))],
    );
  }

  get chartPoints(): string {
    const points = this.chartData;
    return points.map((point, index) => `${this.chartX(index, points.length)},${this.chartY(point.balance)}`).join(' ');
  }

  setEntryFilter(filter: EntryFilter): void {
    this.entryFilter = filter;
    this.currentPage = 1;
  }

  setSearchQuery(value: string): void {
    this.searchQuery = value;
    this.currentPage = 1;
  }

  setChartRange(range: ChartRange): void {
    this.chartRange = range;
  }

  previousPage(): void {
    this.currentPage = Math.max(1, this.currentPage - 1);
  }

  nextPage(): void {
    this.currentPage = Math.min(this.pageCount, this.currentPage + 1);
  }

  clearEntryFilters(): void {
    this.searchQuery = '';
    this.setEntryFilter('ALL');
  }

  save(): void {
    if (this.form.invalid || this.isSaving) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSaving = true;
    this.errorMessage = '';
    this.successMessage = '';
    this.service.addEntry(this.form.getRawValue()).subscribe({
      next: (entry) => {
        this.entries = [entry, ...this.entries];
        this.form.reset({ type: 'INCOME', category: 'Sales', description: '', amount: 0, entryDate: this.today() });
        this.refreshSummary();
        this.refreshGrowth();
        this.successMessage = `${entry.type === 'INCOME' ? 'Income' : 'Expense'} transaction recorded.`;
        this.isSaving = false;
      },
      error: () => {
        this.errorMessage = 'Could not save this transaction. Check the details and try again.';
        this.isSaving = false;
      },
    });
  }

  remove(entry: FinanceEntry): void {
    this.service.deleteEntry(entry.id).subscribe({
      next: () => {
        this.entries = this.entries.filter((item) => item.id !== entry.id);
        this.currentPage = Math.min(this.currentPage, this.pageCount);
        this.refreshSummary();
        this.refreshGrowth();
        this.successMessage = 'Transaction deleted.';
      },
      error: () => this.errorMessage = 'Could not delete this transaction. Try again.',
    });
  }

  editSummary(field: 'income' | 'expenses' | 'balance'): void {
    this.summaryForm.reset({ income: this.summary.income, expenses: this.summary.expenses, balance: this.summary.balance });
    this.editingSummaryField = field;
    this.editingSummary = true;
    this.errorMessage = '';
    this.successMessage = '';
  }

  editEarned(): void {
    this.earnedPriceSnapshot = new Map(
      this.completedOrders.filter((order) => order.id !== undefined).map((order) => [order.id!, order.price]),
    );
    this.editingEarned = true;
    this.errorMessage = '';
    this.successMessage = '';
  }

  cancelEarnedEdit(): void {
    this.completedOrders.forEach((order) => {
      const originalPrice = order.id === undefined ? undefined : this.earnedPriceSnapshot.get(order.id);
      if (originalPrice !== undefined) order.price = originalPrice;
    });
    this.earnedPriceSnapshot.clear();
    this.editingEarned = false;
  }

  saveEarned(): void {
    if (this.isSaving || this.completedOrders.length === 0) return;

    this.isSaving = true;
    forkJoin(this.completedOrders.map((order) => this.ordersService.updateOrderPrice(order))).pipe(
      timeout({ first: 10000 }),
      finalize(() => this.isSaving = false),
    ).subscribe({
      next: (orders) => {
        this.completedOrders = orders;
        this.earnedPriceSnapshot.clear();
        this.editingEarned = false;
        this.updateEarnedFromOrders();
        this.refreshSummary();
        this.refreshGrowth();
        this.successMessage = 'Completed order prices updated.';
      },
      error: () => this.errorMessage = 'Could not save the completed order prices. Your edits are still available to retry.',
    });
  }

  cancelSummaryEdit(): void {
    this.editingSummary = false;
    this.editingSummaryField = null;
  }

  saveSummary(): void {
    if (this.summaryForm.invalid || this.isSaving) {
      this.summaryForm.markAllAsTouched();
      return;
    }

    this.isSaving = true;
    this.errorMessage = '';
    this.successMessage = '';
    const values = this.summaryForm.getRawValue();
    const payload = this.editingSummaryField === 'balance'
      ? { expenses: values.expenses, balance: values.balance }
      : { income: values.income, expenses: values.expenses };
    this.service.updateSummary(payload).pipe(
      finalize(() => this.isSaving = false),
    ).subscribe({
      next: (value) => {
        this.summary = value;
        this.cancelSummaryEdit();
        this.refreshSummary();
        this.successMessage = 'Finance totals updated.';
      },
      error: () => this.errorMessage = 'Could not update the finance totals. Try again.',
    });
  }

  chartX(index: number, pointCount = this.chartData.length): number {
    return pointCount < 2 ? 50 : (index / (pointCount - 1)) * 100;
  }

  chartY(balance: number): number {
    const points = this.chartData;
    const min = Math.min(...points.map((point) => point.balance), 0);
    const max = Math.max(...points.map((point) => point.balance), 0);
    return 90 - ((balance - min) / (max - min || 1)) * 76;
  }

  private refreshSummary(): void {
    this.loadingSummary = true;
    this.service.getSummary().pipe(
      finalize(() => this.loadingSummary = false),
    ).subscribe({
      next: (value) => {
        const completedRevenue = this.completedOrders.length
          ? this.completedOrders.reduce((total, order) => total + Number(order.price || 0), 0)
          : value.completedRevenue;
        this.summary = { ...value, completedRevenue };
        this.summaryForm.reset({ income: value.income, expenses: value.expenses, balance: value.balance });
      },
      error: () => this.errorMessage = 'Could not load the finance summary.',
    });
  }

  private refreshGrowth(): void {
    this.buildGrowthTimeline();
  }

  private updateEarnedFromOrders(): void {
    const completedRevenue = this.completedOrders.reduce((total, order) => total + Number(order.price || 0), 0);
    this.summary = { ...this.summary, completedRevenue };
  }

  private updateExpensesFromEntries(): void {
    const expenses = this.entries.filter((entry) => entry.type === 'EXPENSE').reduce((total, entry) => total + Number(entry.amount || 0), 0);
    if (this.summary.expenses === 0 && expenses > 0) this.summary = { ...this.summary, expenses };
  }

  private buildGrowthTimeline(): void {
    const days = new Map<string, { income: number; expenses: number }>();
    this.entries.forEach((entry) => {
      const point = days.get(entry.entryDate) ?? { income: 0, expenses: 0 };
      if (entry.type === 'INCOME') point.income += Number(entry.amount || 0);
      else point.expenses += Number(entry.amount || 0);
      days.set(entry.entryDate, point);
    });
    this.completedOrders.forEach((order) => {
      const point = days.get(order.orderDate) ?? { income: 0, expenses: 0 };
      point.income += Number(order.price || 0);
      days.set(order.orderDate, point);
    });

    let income = 0;
    let expenses = 0;
    this.growth = [...days.entries()].sort(([first], [second]) => first.localeCompare(second)).map(([date, values]) => {
      income += values.income;
      expenses += values.expenses;
      return { date, income, expenses, balance: income - expenses };
    });
  }

  private today(): string {
    return this.dateKey(new Date());
  }

  private dateKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
