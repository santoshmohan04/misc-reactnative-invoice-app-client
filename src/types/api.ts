/**
 * API DTO types - Request and response shapes
 * These represent the data structures sent to/from the API
 */

import type { User, Customer, Item, Invoice, Payment } from './domain';

/**
 * API response envelope
 */
export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  responseBody?: T;
  error?: string | Record<string, unknown>;
  status?: number;
}

export interface ApiError {
  success: false;
  message?: string;
  error?: string | Record<string, unknown>;
  status?: number;
  responseBody?: Record<string, unknown>;
}

/**
 * Authentication DTOs
 */
export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  refreshToken?: string;
  user?: User;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
}

export interface RegisterResponse {
  token: string;
  refreshToken?: string;
  user?: User;
}

export interface RefreshTokenRequest {
  refresh_token: string;
}

export interface RefreshTokenResponse {
  token: string;
  refreshToken?: string;
}

/**
 * User DTOs
 */
export interface GetUserResponse {
  user: User;
}

export interface UpdateUserRequest {
  name?: string;
  company?: string;
  phone?: string;
  address?: string;
  base_currency?: string;
}

export interface UpdateUserResponse {
  user: User;
}

/**
 * Customer DTOs
 */
export interface GetCustomersResponse {
  customers: Customer[];
}

export interface CreateCustomerRequest {
  name: string;
  email: string;
  company?: string;
  phone?: string;
  mobile?: string;
  addresses?: string[];
}

export interface UpdateCustomerRequest extends CreateCustomerRequest {
  _id: string;
}

export interface UpsertCustomerRequest {
  name: string;
  email?: string;
  company?: string;
  phone?: string;
  mobile?: string;
  addresses?: string[];
  address?: string;
  _id?: string;
}

export interface UpsertCustomerResponse {
  customer: Customer;
}

/**
 * Item DTOs
 */
export interface GetItemsResponse {
  items: Item[];
}

export interface CreateItemRequest {
  name: string;
  price: number;
  description?: string;
}

export interface UpdateItemRequest extends CreateItemRequest {
  _id: string;
  taxRateBps?: number;
}

export type UpsertItemRequest = {
  name: string;
  price: number;
  description?: string;
} & ({ _id: string; taxRateBps?: number } | { _id?: never; taxRateBps?: never });

export interface UpsertItemResponse {
  item: Item;
}

/**
 * Invoice DTOs
 */
export interface GetInvoicesResponse {
  invoices: Invoice[];
}

export interface CreateInvoiceRequest {
  number: string;
  customer: string;
  issued: string;
  due: string;
  items: Array<{
    item: string;
    quantity: number;
    subtotal?: number;
  }>;
  subtotal: number;
  discount: number;
  total: number;
  payment: null;
  notes?: string;
}

export interface UpdateInvoiceRequest extends CreateInvoiceRequest {
  _id: string;
}

export interface UpsertInvoiceRequest {
  number?: string;
  customer: string;
  issued: string;
  due: string;
  items: Array<{
    item: string;
    quantity: number;
    lineId?: string;
    clientLineKey?: string;
    subtotal?: number;
  }>;
  subtotal?: number;
  discount: number;
  total: number;
  payment?: null;
  notes?: string;
  _id?: string;
}

export interface UpsertInvoiceResponse {
  invoice: Invoice;
}

/**
 * Payment DTOs
 */
export interface CreatePaymentRequest {
  invoice: string;
  amount: string;
  currency?: string;
  method?: 'card' | 'cash' | 'bank_transfer' | 'check';
  status?: 'pending' | 'completed' | 'failed' | 'cancelled';
}

export interface CreatePaymentResponse {
  payment: Payment;
}

export interface SendInvoiceEmailRequest {
  invoiceId: string;
}

export interface SendInvoiceEmailResponse {
  success: boolean;
  message: string;
}
