import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CustomeListComponent } from './custome-list.component';

describe('CustomeListComponent', () => {
  let component: CustomeListComponent;
  let fixture: ComponentFixture<CustomeListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ CustomeListComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(CustomeListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
