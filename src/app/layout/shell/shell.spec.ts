import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CanActivateFn, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { Auth } from '../../core/auth';
import { InventoryService } from '../../core/inventory';
import { Orders } from '../../core/orders';
import { Shell } from './shell';

@Component({ standalone: true, template: '' })
class LoadingTestPage {}

let resolveSlowGuard: ((allowed: boolean) => void) | undefined;
const slowNavigationGuard: CanActivateFn = () => new Promise<boolean>((resolve) => {
  resolveSlowGuard = resolve;
});

describe('Shell', () => {
  let component: Shell;
  let fixture: ComponentFixture<Shell>;

  beforeEach(async () => {
    resolveSlowGuard = undefined;
    await TestBed.configureTestingModule({
      imports: [Shell],
      providers: [
        provideRouter([
          { path: 'fast', component: LoadingTestPage },
          { path: 'slow', component: LoadingTestPage, canActivate: [slowNavigationGuard] },
        ]),
        { provide: Auth, useValue: { logout: () => of(undefined) } },
        { provide: Orders, useValue: { loadOrders: () => of([]), getOrders: () => [] } },
        { provide: InventoryService, useValue: { loadItems: () => of([]), getItems: () => [] } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Shell);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the loading screen only for slow navigation and hides it when navigation ends', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/fast');
    expect(component.isNavigating()).toBe(false);

    const navigation = router.navigateByUrl('/slow');
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(component.isNavigating()).toBe(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Preparing your workspace');

    if (!resolveSlowGuard) throw new Error('Slow navigation guard did not start.');
    resolveSlowGuard(true);
    await navigation;

    expect(component.isNavigating()).toBe(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.route-loading-overlay')).toBeNull();
  });
});
