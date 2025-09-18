import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router } from '@angular/router';
import { CustomerDetails } from 'src/app/core/models/customer.model';
import { CustomerService } from 'src/app/core/services/customer.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-customer-detail',
  templateUrl: './customer-detail.component.html',
  styleUrls: ['./customer-detail.component.scss']
})
export class CustomerDetailComponent implements OnInit {

customerDetails?: CustomerDetails;
  loading = true;
  error?: string;
  customerId?: string;
  
  // Form states
  showOrderForm = false;
  showPaymentForm = false;
  submitting = false;
  
  // Forms
  orderForm: FormGroup;
  paymentForm: FormGroup;
  
  // Table columns
  orderDisplayedColumns: string[] = ['orderId', 'amount', 'status', 'date'];
  paymentDisplayedColumns: string[] = ['paymentId', 'amount', 'method', 'status', 'gateway', 'date'];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private customerService: CustomerService,
    private fb: FormBuilder,
    private snackBar: MatSnackBar,
    private dialog: MatDialog
  ) {
    this.orderForm = this.fb.group({
      orderId: ['', Validators.required],
      amount: ['', [Validators.required, Validators.min(0)]],
      paymentMethod: ['', Validators.required],
      paymentStatus: ['completed'],
      transactionReference: ['', Validators.required],
      paymentGateway: ['', Validators.required]
    });

    this.paymentForm = this.fb.group({
      paymentId: ['', Validators.required],
      amount: ['', [Validators.required, Validators.min(0)]],
      paymentMethod: ['', Validators.required],
      paymentStatus: ['completed', Validators.required],
      transactionReference: ['', Validators.required],
      paymentGateway: ['', Validators.required]
    });
  }

  ngOnInit(): void {
    this.customerId = this.route.snapshot.paramMap.get('id') || undefined;
    if (this.customerId) {
      this.loadCustomerDetails();
    } else {
      this.error = 'Customer ID not found';
      this.loading = false;
    }
  }

  loadCustomerDetails(): void {
    if (!this.customerId) return;
    
    this.loading = true;
    this.error = undefined;
    
    this.customerService.getCustomerById(this.customerId).subscribe({
      next: (response) => {
        if (response.success) {
          this.customerDetails = response.data;
        } else {
          this.error = 'Failed to load customer details';
        }
        this.loading = false;
      },
      error: (error) => {
        this.error = error.message || 'Failed to load customer details';
        this.loading = false;
      }
    });
  }

  getInitials(): string {
    if (!this.customerDetails) return 'U';
    const firstName = this.customerDetails.personalInfo.firstName || '';
    const lastName = this.customerDetails.personalInfo.lastName || '';
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || 'U';
  }

  getFullName(): string {
    if (!this.customerDetails) return 'Unknown User';
    const firstName = this.customerDetails.personalInfo.firstName || '';
    const lastName = this.customerDetails.personalInfo.lastName || '';
    return `${firstName} ${lastName}`.trim() || 'Unknown User';
  }

  getPhoneNumber(): string {
    if (!this.customerDetails) return 'N/A';
    return this.customerDetails.personalInfo.phoneNumber || 'N/A';
  }

  getAccountType(): string {
    if (!this.customerDetails) return 'basic';
    return this.customerDetails.personalInfo.accountType || 'basic';
  }

  goBack(): void {
    this.router.navigate(['/customers']);
  }

  editCustomer(): void {
    if (this.customerId) {
      this.router.navigate(['/customers', this.customerId, 'edit']);
    }
  }

  deleteCustomer(): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        title: 'Delete Customer',
        message: 'Are you sure you want to delete this customer? This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result && this.customerId) {
        this.customerService.deleteCustomer(this.customerId).subscribe({
          next: () => {
            this.snackBar.open('Customer deleted successfully', 'Close', {
              duration: 3000
            });
            this.router.navigate(['/customers']);
          },
          error: (error) => {
            this.snackBar.open('Error deleting customer', 'Close', {
              duration: 3000
            });
          }
        });
      }
    });
  }

  addAddress(): void {
    this.snackBar.open('Address management coming soon!', 'Close', { duration: 3000 });
  }

  editAddress(address: any, index: number): void {
    this.snackBar.open('Address editing coming soon!', 'Close', { duration: 3000 });
  }

  deleteAddress(index: number): void {
    this.snackBar.open('Address deletion coming soon!', 'Close', { duration: 3000 });
  }

  addOrder(): void {
    this.orderForm.reset({
      orderId: this.generateOrderId(),
      paymentStatus: 'completed',
      paymentGateway: 'razorpay'
    });
    this.showOrderForm = true;
  }

  submitOrder(): void {
    if (this.orderForm.valid && this.customerId) {
      this.submitting = true;
      const orderData = this.orderForm.value;
      
      this.customerService.addOrder(this.customerId, orderData).subscribe({
        next: () => {
          this.snackBar.open('Order added successfully', 'Close', { duration: 3000 });
          this.showOrderForm = false;
          this.submitting = false;
          this.loadCustomerDetails(); // Reload to show new order
        },
        error: (error) => {
          this.snackBar.open('Error adding order', 'Close', { duration: 3000 });
          this.submitting = false;
        }
      });
    }
  }

  cancelOrderForm(): void {
    this.showOrderForm = false;
    this.orderForm.reset();
  }

  addPayment(): void {
    this.paymentForm.reset({
      paymentId: this.generatePaymentId(),
      paymentStatus: 'completed',
      paymentGateway: 'razorpay'
    });
    this.showPaymentForm = true;
  }

  submitPayment(): void {
    if (this.paymentForm.valid && this.customerId) {
      this.submitting = true;
      const paymentData = this.paymentForm.value;
      
      this.customerService.addPayment(this.customerId, paymentData).subscribe({
        next: () => {
          this.snackBar.open('Payment added successfully', 'Close', { duration: 3000 });
          this.showPaymentForm = false;
          this.submitting = false;
          this.loadCustomerDetails(); // Reload to show new payment
        },
        error: (error) => {
          this.snackBar.open('Error adding payment', 'Close', { duration: 3000 });
          this.submitting = false;
        }
      });
    }
  }

  cancelPaymentForm(): void {
    this.showPaymentForm = false;
    this.paymentForm.reset();
  }

  private generateOrderId(): string {
    return `ORD_${Date.now()}`;
  }

  private generatePaymentId(): string {
    return `PAY_${Date.now()}`;
  }

}
