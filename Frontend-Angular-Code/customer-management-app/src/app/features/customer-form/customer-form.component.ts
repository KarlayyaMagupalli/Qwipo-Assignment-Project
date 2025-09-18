import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router } from '@angular/router';
import { Address, Customer } from 'src/app/core/models/customer.model';
import { CustomerService } from 'src/app/core/services/customer.service';

@Component({
  selector: 'app-customer-form',
  templateUrl: './customer-form.component.html',
  styleUrls: ['./customer-form.component.scss'],
})
export class CustomerFormComponent implements OnInit {
  customerForm!: FormGroup;
  loading = false;
  isEdit = false;
  customerId?: string;

  constructor(
    private fb: FormBuilder,
    private customerService: CustomerService,
    private router: Router,
    private route: ActivatedRoute,
    private snackBar: MatSnackBar
  ) {
    this.initializeForm();
  }

  ngOnInit(): void {
    this.customerId = this.route.snapshot.paramMap.get('id') || undefined;
    this.isEdit = !!this.customerId && this.router.url.includes('/edit');

    if (this.isEdit && this.customerId) {
      this.loadCustomerData(this.customerId);
    }
  }

  private initializeForm(): void {
    this.customerForm = this.fb.group({
      // Personal Information
      firstName: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.pattern(/^[a-zA-Z\s]+$/),
        ],
      ],
      lastName: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.pattern(/^[a-zA-Z\s]+$/),
        ],
      ],
      email: [
        '',
        [
          Validators.required,
          Validators.email,
          Validators.pattern(
            /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
          ),
        ],
      ],
      phoneNumber: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
      accountType: ['basic', Validators.required],

      // Address Information (only for create)
      addressLine1: [''],
      addressLine2: [''],
      city: [''],
      state: [''],
      pinCode: [''],
      country: ['India'],
      addressType: ['home'],
    });

    // Add address validation for create mode
    if (!this.isEdit) {
      this.customerForm
        .get('addressLine1')
        ?.setValidators([Validators.required]);
      this.customerForm.get('city')?.setValidators([Validators.required]);
      this.customerForm.get('state')?.setValidators([Validators.required]);
      this.customerForm
        .get('pinCode')
        ?.setValidators([Validators.required, Validators.pattern(/^\d{6}$/)]);
      this.customerForm.get('country')?.setValidators([Validators.required]);
      this.customerForm
        .get('addressType')
        ?.setValidators([Validators.required]);
    }
  }

  private loadCustomerData(id: string): void {
    this.loading = true;
    this.customerService.getCustomerById(id).subscribe({
      next: (response) => {
        if (response.success) {
          const customer = response.data.personalInfo;
          this.customerForm.patchValue({
            firstName: customer.firstName,
            lastName: customer.lastName,
            email: customer.email,
            phoneNumber: customer.phoneNumber,
            accountType: customer.accountType,
          });
        }
        this.loading = false;
      },
      error: (error) => {
        this.snackBar.open('Error loading customer data', 'Close', {
          duration: 3000,
          panelClass: ['error-snackbar'],
        });
        this.loading = false;
      },
    });
  }

  onSubmit(): void {
    if (this.customerForm.valid) {
      this.loading = true;

      if (this.isEdit && this.customerId) {
        this.updateCustomer();
      } else {
        this.createCustomer();
      }
    } else {
      this.markFormGroupTouched(this.customerForm);
      this.snackBar.open('Please fix the errors in the form', 'Close', {
        duration: 3000,
        panelClass: ['error-snackbar'],
      });
    }
  }

  private createCustomer(): void {
    const formValue = this.customerForm.value;

    const customer: Customer = {
      firstName: formValue.firstName.trim(),
      lastName: formValue.lastName.trim(),
      email: formValue.email.trim().toLowerCase(),
      phoneNumber: formValue.phoneNumber,
      accountType: formValue.accountType,
    };

    const address: Address = {
      addressLine1: formValue.addressLine1.trim(),
      addressLine2: formValue.addressLine2?.trim() || '',
      city: formValue.city.trim(),
      state: formValue.state.trim(),
      pinCode: formValue.pinCode,
      country: formValue.country,
      addressType: formValue.addressType,
    };

    this.customerService.createCustomer(customer, address).subscribe({
      next: (response) => {
        this.loading = false;
        if (response.success) {
          this.snackBar.open('Customer created successfully!', 'Close', {
            duration: 3000,
            panelClass: ['success-snackbar'],
          });
          this.router.navigate(['/customers']);
        }
      },
      error: (error) => {
        this.loading = false;
        this.snackBar.open(
          error.message || 'Error creating customer. Please try again.',
          'Close',
          {
            duration: 5000,
            panelClass: ['error-snackbar'],
          }
        );
      },
    });
  }

  private updateCustomer(): void {
    const formValue = this.customerForm.value;

    const updates: Partial<Customer> = {
      firstName: formValue.firstName.trim(),
      lastName: formValue.lastName.trim(),
      email: formValue.email.trim().toLowerCase(),
      phoneNumber: formValue.phoneNumber,
      accountType: formValue.accountType,
    };

    this.customerService.updateCustomer(this.customerId!, updates).subscribe({
      next: (response) => {
        this.loading = false;
        if (response.success) {
          this.snackBar.open('Customer updated successfully!', 'Close', {
            duration: 3000,
            panelClass: ['success-snackbar'],
          });
          this.router.navigate(['/customers', this.customerId]);
        }
      },
      error: (error) => {
        this.loading = false;
        this.snackBar.open(
          error.message || 'Error updating customer. Please try again.',
          'Close',
          {
            duration: 5000,
            panelClass: ['error-snackbar'],
          }
        );
      },
    });
  }

  private markFormGroupTouched(formGroup: FormGroup): void {
    Object.keys(formGroup.controls).forEach((field) => {
      const control = formGroup.get(field);
      control?.markAsTouched({ onlySelf: true });
    });
  }

  getFieldError(fieldName: string): string | null {
    const field = this.customerForm.get(fieldName);
    if (field && field.invalid && (field.dirty || field.touched)) {
      if (field.errors?.['required']) {
        return `${this.getFieldLabel(fieldName)} is required`;
      }
      if (field.errors?.['email']) {
        return 'Please enter a valid email address';
      }
      if (field.errors?.['pattern']) {
        switch (fieldName) {
          case 'firstName':
          case 'lastName':
            return 'Please enter a valid name (letters only)';
          case 'phoneNumber':
            return 'Please enter a valid 10-digit phone number';
          case 'pinCode':
            return 'Please enter a valid 6-digit PIN code';
          default:
            return 'Please enter a valid format';
        }
      }
      if (field.errors?.['minLength']) {
        return `${this.getFieldLabel(fieldName)} must be at least ${
          field.errors['minLength'].requiredLength
        } characters`;
      }
    }
    return null;
  }

  private getFieldLabel(fieldName: string): string {
    const labels: { [key: string]: string } = {
      firstName: 'First name',
      lastName: 'Last name',
      email: 'Email',
      phoneNumber: 'Phone number',
      accountType: 'Account type',
      addressLine1: 'Address line 1',
      city: 'City',
      state: 'State',
      pinCode: 'PIN code',
      country: 'Country',
      addressType: 'Address type',
    };
    return labels[fieldName] || fieldName;
  }

  goBack(): void {
    if (this.isEdit && this.customerId) {
      this.router.navigate(['/customers', this.customerId]);
    } else {
      this.router.navigate(['/customers']);
    }
  }
}
