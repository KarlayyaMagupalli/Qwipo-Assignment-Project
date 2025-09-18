export interface Customer {
  id?: string;
  firstName?: string;
  lastName?: string;
  first_name?: string;  // API response format
  last_name?: string;   // API response format
  phoneNumber?: string;
  phone_number?: string; // API response format
  email: string;
  accountType?: 'basic' | 'premium' | 'enterprise';
  account_type?: 'basic' | 'premium' | 'enterprise'; // API response format
  createdAt?: string;
  created_at?: string;  // API response format
  updatedAt?: string;
  updated_at?: string;  // API response format
  isActive?: boolean;
  is_active?: boolean;  // API response format
  addresses?: AddressInfo[];
}

export interface Address {
  id?: string;
  addressLine1: string;
  address_line1?: string; // API response format
  addressLine2?: string;
  address_line2?: string; // API response format
  city: string;
  state: string;
  pinCode: string;
  pin_code?: string; // API response format
  country: string;
  addressType: 'home' | 'office' | 'billing' | 'shipping';
  address_type?: 'home' | 'office' | 'billing' | 'shipping'; // API response format
  isPrimary?: boolean;
  is_primary?: boolean; // API response format
}

export interface AddressInfo {
  city: string;
  pin_code: string;
  state: string;
}

export interface CustomerDetails {
  personalInfo: Customer;
  addresses: Address[];
  hasOnlyOneAddress: boolean;
  orderHistory: Order[];
  paymentHistory: Payment[];
}

export interface Order {
  id?: string;
  orderId: string;
  amount: number;
  status?: string;
  paymentId?: string;
  paymentMethod?: string;
  paymentStatus?: 'pending' | 'completed' | 'failed';
  transactionReference?: string;
  paymentGateway?: string;
  createdAt?: string;
  created_at?: string;
}

export interface Payment {
  id?: string;
  paymentId: string;
  amount: number;
  paymentMethod: string;
  paymentStatus: 'pending' | 'completed' | 'failed';
  transactionReference: string;
  paymentGateway: string;
  createdAt?: string;
  created_at?: string;
}

export interface CustomerSearchFilters {
  name?: string;
  city?: string;
  state?: string;
  pinCode?: string;
}

export interface PaginationInfo {
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface CustomerListResponse {
  success: boolean;
  data: Customer[];
  pagination: PaginationInfo;
}

export interface CustomerDetailsResponse {
  success: boolean;
  data: CustomerDetails;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}