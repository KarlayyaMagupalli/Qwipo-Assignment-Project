import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject, throwError } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import {
  Customer,
  Address,
  CustomerDetails,
  CustomerListResponse,
  CustomerDetailsResponse,
  CustomerSearchFilters,
  Payment,
  Order,
  ApiResponse
} from '../models/customer.model';

@Injectable({
  providedIn: 'root'
})
export class CustomerService {
  private baseUrl = 'http://localhost:3000/api';
  private customersSubject = new BehaviorSubject<Customer[]>([]);
  public customers$ = this.customersSubject.asObservable();

  constructor(private http: HttpClient) {}

  // Create new customer
  createCustomer(customer: Customer, address: Address): Observable<ApiResponse<any>> {
    const payload = {
      customer: {
        firstName: customer.firstName,
        lastName: customer.lastName,
        phoneNumber: customer.phoneNumber,
        email: customer.email,
        accountType: customer.accountType
      },
      address: {
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2,
        city: address.city,
        state: address.state,
        pinCode: address.pinCode,
        country: address.country,
        addressType: address.addressType
      }
    };

    return this.http.post<ApiResponse<any>>(`${this.baseUrl}/customers`, payload)
      .pipe(
        catchError(this.handleError)
      );
  }

  // Get all customers with pagination and filters
  getCustomers(
    limit: number = 10,
    offset: number = 0,
    filters?: CustomerSearchFilters
  ): Observable<CustomerListResponse> {
    let params = new HttpParams()
      .set('limit', limit.toString())
      .set('offset', offset.toString());

    if (filters) {
      if (filters.name) params = params.set('name', filters.name);
      if (filters.city) params = params.set('city', filters.city);
      if (filters.state) params = params.set('state', filters.state);
      if (filters.pinCode) params = params.set('pinCode', filters.pinCode);
    }

    return this.http.get<CustomerListResponse>(`${this.baseUrl}/customers`, { params })
      .pipe(
        map(response => {
          // Transform API response to match our interface
          const transformedCustomers = response.data.map(customer => ({
            ...customer,
            firstName: customer.first_name || customer.firstName,
            lastName: customer.last_name || customer.lastName,
            phoneNumber: customer.phone_number || customer.phoneNumber,
            accountType: customer.account_type || customer.accountType,
            createdAt: customer.created_at || customer.createdAt,
            updatedAt: customer.updated_at || customer.updatedAt,
            isActive: customer.is_active !== undefined ? customer.is_active : customer.isActive
          }));
          
          this.customersSubject.next(transformedCustomers);
          return {
            ...response,
            data: transformedCustomers
          };
        }),
        catchError(this.handleError)
      );
  }

  // Get customer details by ID
  getCustomerById(id: string): Observable<CustomerDetailsResponse> {
    return this.http.get<CustomerDetailsResponse>(`${this.baseUrl}/customers/${id}`)
      .pipe(
        map(response => {
          // Transform the response to match our interface
          if (response.success && response.data.personalInfo) {
            const personalInfo = response.data.personalInfo;
            response.data.personalInfo = {
              ...personalInfo,
              firstName: personalInfo.firstName,
              lastName: personalInfo.lastName,
              phoneNumber: personalInfo.phoneNumber,
              accountType: personalInfo.accountType,
              createdAt: personalInfo.createdAt
            };
          }
          return response;
        }),
        catchError(this.handleError)
      );
  }

  // Update customer
  updateCustomer(id: string, updates: Partial<Customer>): Observable<ApiResponse<any>> {
    return this.http.put<ApiResponse<any>>(`${this.baseUrl}/customers/${id}`, updates)
      .pipe(
        catchError(this.handleError)
      );
  }

  // Delete customer
  deleteCustomer(id: string): Observable<ApiResponse<any>> {
    return this.http.delete<ApiResponse<any>>(`${this.baseUrl}/customers/${id}`)
      .pipe(
        catchError(this.handleError)
      );
  }

  // Add payment for customer
  addPayment(customerId: string, payment: Payment): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(
      `${this.baseUrl}/customers/${customerId}/payments`,
      payment
    ).pipe(
      catchError(this.handleError)
    );
  }

  // Add order for customer
  addOrder(customerId: string, order: Order): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(
      `${this.baseUrl}/customers/${customerId}/orders`,
      order
    ).pipe(
      catchError(this.handleError)
    );
  }

  // Get customer orders
  getCustomerOrders(customerId: string): Observable<ApiResponse<Order[]>> {
    return this.http.get<ApiResponse<Order[]>>(
      `${this.baseUrl}/customers/${customerId}/orders`
    ).pipe(
      catchError(this.handleError)
    );
  }

  // Error handling
  private handleError(error: any): Observable<never> {
    let errorMessage = 'An error occurred';
    
    if (error.error instanceof ErrorEvent) {
      errorMessage = `Error: ${error.error.message}`;
    } else {
      errorMessage = error.error?.message || `Error Code: ${error.status}\nMessage: ${error.message}`;
    }
    
    console.error('API Error:', error);
    return throwError(() => new Error(errorMessage));
  }

  // Search customers
  searchCustomers(searchTerm: string): Observable<Customer[]> {
    return this.customers$.pipe(
      map(customers => 
        customers.filter(customer => {
          const firstName = customer.firstName ||  '';
          const lastName = customer.lastName || '';
          const email = customer.email || '';
          
          return firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                 lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                 email.toLowerCase().includes(searchTerm.toLowerCase());
        })
      )
    );
  }
}