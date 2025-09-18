import { Component, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { PageEvent } from '@angular/material/paginator';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil } from 'rxjs/operators';
import { Customer, CustomerSearchFilters, PaginationInfo } from 'src/app/core/models/customer.model';
import { CustomerService } from 'src/app/core/services/customer.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-custome-list',
  templateUrl: './custome-list.component.html',
  styleUrls: ['./custome-list.component.scss'],
})
export class CustomeListComponent implements OnInit {
  customers: Customer[] = [];
  loading = false;
  currentPage = 0;
  pagination: PaginationInfo = {
    total: 0,
    limit: 10,
    offset: 0,
    hasMore: false,
  };

  // Form controls for filters
  searchControl = new FormControl('');
  cityControl = new FormControl('');
  stateControl = new FormControl('');
  pinCodeControl = new FormControl('');

  private destroy$ = new Subject<void>();

  constructor(
    private customerService: CustomerService,
    private router: Router,
    private dialog: MatDialog,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.setupFilterSubscriptions();
    this.loadCustomers();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupFilterSubscriptions(): void {
    // Debounce search inputs
    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe(() => this.applyFilters());

    this.cityControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe(() => this.applyFilters());

    this.stateControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe(() => this.applyFilters());

    this.pinCodeControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe(() => this.applyFilters());
  }

  loadCustomers(): void {
    this.loading = true;
    const filters = this.getActiveFilters();

    this.customerService
      .getCustomers(this.pagination.limit, this.pagination.offset, filters)
      .subscribe({
        next: (response) => {
          this.customers = response.data;
          this.pagination = response.pagination;
          this.loading = false;
        },
        error: (error) => {
          console.error('Error loading customers:', error);
          this.snackBar.open(
            'Error loading customers. Please try again.',
            'Close',
            {
              duration: 3000,
              panelClass: ['error-snackbar'],
            }
          );
          this.loading = false;
        },
      });
  }

  private getActiveFilters(): CustomerSearchFilters {
    const filters: CustomerSearchFilters = {};

    if (this.searchControl.value?.trim()) {
      filters.name = this.searchControl.value.trim();
    }
    if (this.cityControl.value?.trim()) {
      filters.city = this.cityControl.value.trim();
    }
    if (this.stateControl.value?.trim()) {
      filters.state = this.stateControl.value.trim();
    }
    if (this.pinCodeControl.value?.trim()) {
      filters.pinCode = this.pinCodeControl.value.trim();
    }

    return filters;
  }

  applyFilters(): void {
    this.currentPage = 0;
    this.pagination.offset = 0;
    this.loadCustomers();
  }

  clearFilters(): void {
    this.searchControl.setValue('');
    this.cityControl.setValue('');
    this.stateControl.setValue('');
    this.pinCodeControl.setValue('');
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex;
    this.pagination.limit = event.pageSize;
    this.pagination.offset = event.pageIndex * event.pageSize;
    this.loadCustomers();
  }

  trackByCustomerId(index: number, customer: Customer): string {
    return customer.id || index.toString();
  }

  getInitials(customer: Customer): string {
    const firstName = customer.firstName || customer.first_name || '';
    const lastName = customer.lastName || customer.last_name || '';
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || 'U';
  }

  getFullName(customer: Customer): string {
    const firstName = customer.firstName || customer.first_name || '';
    const lastName = customer.lastName || customer.last_name || '';
    return `${firstName} ${lastName}`.trim() || 'Unknown User';
  }

  getPhoneNumber(customer: Customer): string {
    return customer.phoneNumber || customer.phone_number || 'N/A';
  }

  getAccountType(customer: Customer): string {
    return customer.accountType || customer.account_type || 'basic';
  }

  getCreatedAt(customer: Customer): string | undefined {
    return customer.createdAt || customer.created_at;
  }

  createCustomer(): void {
    this.router.navigate(['/customers/create']);
  }

  viewCustomer(id: string): void {
    this.router.navigate(['/customers', id]);
  }

  editCustomer(id: string, event: Event): void {
    event.stopPropagation();
    this.router.navigate(['/customers', id, 'edit']);
  }

  deleteCustomer(id: string, event: Event): void {
    event.stopPropagation();

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        title: 'Delete Customer',
        message:
          'Are you sure you want to delete this customer? This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel',
      },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.customerService.deleteCustomer(id).subscribe({
          next: () => {
            this.snackBar.open('Customer deleted successfully', 'Close', {
              duration: 3000,
              panelClass: ['success-snackbar'],
            });
            this.loadCustomers();
          },
          error: (error) => {
            this.snackBar.open(
              'Error deleting customer. Please try again.',
              'Close',
              {
                duration: 3000,
                panelClass: ['error-snackbar'],
              }
            );
          },
        });
      }
    });
  }
}
