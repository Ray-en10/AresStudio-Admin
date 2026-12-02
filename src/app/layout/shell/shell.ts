import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, inject, OnInit } from '@angular/core';
import { signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
  RouterOutlet,
  RouterLink,
  RouterLinkActive,
} from '@angular/router';
import { Auth } from '../../core/auth';
import { InventoryService } from '../../core/inventory';
import { OrderRecord, Orders } from '../../core/orders';

interface GlobalSearchResult {
  label: string;
  detail: string;
  route: string;
  query: string;
}

function isNarrowViewport(): boolean {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(max-width: 980px)').matches;
}

@Component({
  selector: 'app-shell',
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell implements OnInit {
  private readonly themeStorageKey = 'ares3d-theme-v2';
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly ordersService = inject(Orders);
  private readonly inventoryService = inject(InventoryService);
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  isMobileScreen = isNarrowViewport();
  sidebarCollapsed = this.isMobileScreen;
  searchTerm = '';
  searchFocused = false;
  searchLoading = true;
  isNavigating = signal(false);
  darkMode = false;
  private navigationDelayTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    // Start new browser sessions in light mode. A choice made with this
    // version is then remembered on later visits.
    this.darkMode = typeof localStorage !== 'undefined' &&
      localStorage.getItem(this.themeStorageKey) === 'dark';
    this.applyTheme();
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        if (this.navigationDelayTimer) clearTimeout(this.navigationDelayTimer);
        this.isNavigating.set(false);
        this.navigationDelayTimer = setTimeout(() => {
          this.isNavigating.set(true);
          this.navigationDelayTimer = null;
        }, 160);
      } else if (
        event instanceof NavigationEnd ||
        event instanceof NavigationCancel ||
        event instanceof NavigationError
      ) {
        if (this.navigationDelayTimer) clearTimeout(this.navigationDelayTimer);
        this.navigationDelayTimer = null;
        this.isNavigating.set(false);
      }
    });

    let requestsComplete = 0;
    const finishRequest = () => {
      requestsComplete += 1;
      if (requestsComplete === 2) this.searchLoading = false;
    };
    this.ordersService.loadOrders().subscribe({ next: finishRequest, error: finishRequest });
    this.inventoryService.loadItems().subscribe({ next: finishRequest, error: finishRequest });
  }

  toggleTheme(): void {
    this.darkMode = !this.darkMode;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.themeStorageKey, this.darkMode ? 'dark' : 'light');
    }
    this.applyTheme();
  }

  private applyTheme(): void {
    if (typeof document !== 'undefined') document.documentElement.classList.toggle('dark-theme', this.darkMode);
  }

  get searchResults(): GlobalSearchResult[] {
    const query = this.searchTerm.trim().toLowerCase();
    if (query.length < 2) return [];

    const orderResults = this.ordersService.getOrders()
      .filter((order) => this.orderSearchText(order).includes(query))
      .slice(0, 5)
      .map((order) => this.orderResult(order));
    const inventoryResults = this.inventoryService.getItems()
      .filter((item) => `${item.name} ${item.category} ${item.color} ${item.unit}`.toLowerCase().includes(query))
      .slice(0, 5)
      .map((item) => ({
        label: item.name,
        detail: item.color
          ? `${item.category} · ${item.color} · ${item.quantity} ${item.unit}`
          : `${item.category} · ${item.quantity} ${item.unit}`,
        route: '/inventory',
        query: item.name,
      }));

    return [...orderResults, ...inventoryResults].slice(0, 8);
  }

  submitSearch(event: Event): void {
    event.preventDefault();
    const firstResult = this.searchResults[0];
    if (firstResult) this.openSearchResult(firstResult);
  }

  openSearchResult(result: GlobalSearchResult): void {
    this.searchFocused = false;
    this.closeMobileNavigation();
    this.router.navigate([result.route], { queryParams: { q: result.query } });
  }

  @HostListener('document:click', ['$event'])
  closeSearchOutside(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target as Node)) this.searchFocused = false;
  }

  toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  closeMobileNavigation(): void {
    if (this.isMobileScreen) this.sidebarCollapsed = true;
  }

  @HostListener('window:resize')
  updateMobileNavigation(): void {
    const isMobileScreen = isNarrowViewport();
    if (isMobileScreen !== this.isMobileScreen) {
      this.isMobileScreen = isMobileScreen;
      this.sidebarCollapsed = isMobileScreen;
    }
  }

  logout(): void {
    this.auth.logout().subscribe({
      next: () => this.router.navigate(['/login']),
      error: () => this.router.navigate(['/login']),
    });
  }

  private orderSearchText(order: OrderRecord): string {
    return `${order.orderId} ${order.firstName} ${order.lastName} ${order.phone} ${order.address} ${order.description}`.toLowerCase();
  }

  private orderResult(order: OrderRecord): GlobalSearchResult {
    return {
      label: `#${order.orderId}`,
      detail: `${order.firstName} ${order.lastName} · ${order.status}`,
      route: '/orders',
      query: order.orderId,
    };
  }

}