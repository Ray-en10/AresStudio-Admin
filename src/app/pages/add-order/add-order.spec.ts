import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AddOrder } from './add-order';

describe('AddOrder', () => {
  let component: AddOrder;
  let fixture: ComponentFixture<AddOrder>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddOrder],
    }).compileComponents();

    fixture = TestBed.createComponent(AddOrder);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should default the order status to pending', () => {
    expect(component.orderForm.get('status')?.value).toBe('Pending');
  });

  it('should allow adding and removing model rows', () => {
    expect(component.orderLines.length).toBe(1);

    component.addOrderLine();
    expect(component.orderLines.length).toBe(2);

    component.removeOrderLine(0);
    expect(component.orderLines.length).toBe(1);
  });

  it('should require either a model link or a description', () => {
    const description = component.orderForm.controls.description;
    const modelUrl = component.orderLines.at(0).controls.modelUrl;

    expect(component.orderForm.hasError('descriptionOrModelLinkRequired')).toBe(true);

    description.setValue('Custom 3D print');
    expect(component.orderForm.hasError('descriptionOrModelLinkRequired')).toBe(false);

    description.setValue(' ');
    modelUrl.setValue('https://example.com/model');
    expect(component.orderForm.hasError('descriptionOrModelLinkRequired')).toBe(false);
  });

  it('should not ask the user to enter an order ID', () => {
    expect('orderId' in component.orderForm.controls).toBe(false);
  });

  it('should accept only web links for model references', () => {
    const modelUrl = component.orderLines.at(0).controls.modelUrl;

    modelUrl.setValue('https://example.com/model');
    expect(modelUrl.valid).toBe(true);

    modelUrl.setValue('data:model/stl;base64,abc');
    expect(modelUrl.hasError('pattern')).toBe(true);
  });

  it('should not render upload controls for order models or images', () => {
    expect(fixture.nativeElement.querySelector('input[type="file"]')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Reference images');
  });
});
