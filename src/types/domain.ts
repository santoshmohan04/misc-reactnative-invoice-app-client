/**
 * Domain types - Core business entities
 * These represent the shape of data in the application domain
 */

/**
 * User/Authentication types
 */
export interface User {
  _id?: string;
  email?: string;
  name?: string;
  company?: string;
  phone?: string;
  address?: string;
  base_currency?: string;
  createdAt?: number;
  updatedAt?: number;
}

export interface AuthCredentials {
  access_token: string;
  refresh_token?: string | null;
  user?: User;
}

/**
 * Customer types
 */
export interface Customer {
  _id?: string;
  name: string;
  email?: string;
  company?: string;
  phone?: string;
  mobile?: string;
  address?: string;
  addresses?: string[];
  createdAt?: number;
  updatedAt?: number;
}

/**
 * Item types
 */
export interface Item {
  _id?: string;
  name: string;
  price?: number | string;
  taxRateBps?: number;
  description?: string;
  createdAt?: number;
  updatedAt?: number;
}

/**
 * Invoice types
 */
export interface InvoiceItem {
  _id?: string;
  clientLineKey?: string;
  description?: string;
  descriptionSnapshot?: string;
  quantity: number;
  price?: number | string;
  unitPrice?: number | string;
  discount?: number | string;
  subtotal?: number | string;
  taxableAmount?: number | string;
  taxRateBps?: number;
  taxAmount?: number | string;
  total?: number | string;
  item?: string | { _id?: string; id?: string; name?: string; description?: string };
}

export interface InvoiceSnapshotParty {
  _id?: string;
  id?: string;
  name?: string;
  company?: string;
  email?: string;
  phone?: string;
  address?: string;
  addresses?: string[];
}

export interface InvoiceSnapshotLine {
  itemId?: string;
  name?: string;
  description?: string;
  quantity: number;
  unitPrice?: number | string;
  subtotal?: number | string;
  discount?: number | string;
  taxableAmount?: number | string;
  taxRateBps?: number;
  taxAmount?: number | string;
  total?: number | string;
}

export interface InvoiceSnapshot {
  version?: number;
  invoiceNumber?: string;
  currency?: string;
  currencyPrecision?: number;
  merchant?: InvoiceSnapshotParty;
  customer?: InvoiceSnapshotParty;
  items?: InvoiceSnapshotLine[];
  totals?: {
    subtotal?: number | string;
    discount?: number | string;
    taxableSubtotal?: number | string;
    tax?: number | string;
    total?: number | string;
  };
}

export interface Invoice {
  _id?: string;
  id?: string;
  number: string;
  customer?: string | InvoiceSnapshotParty;
  customer_name?: string;
  issued: string | number; // ISO date or Unix timestamp
  due: string | number; // ISO date or Unix timestamp
  items?: InvoiceItem[];
  subtotal?: number | string;
  discount?: number | string;
  tax?: number | string;
  total?: number | string;
  currency?: string;
  currencyPrecision?: number;
  amount_paid?: number | string;
  amount_due?: number | string;
  payment?: string | { _id?: string; id?: string; status?: string; amountDue?: number | string; amountPaid?: number | string; currency?: string } | null;
  payments?: Payment[];
  status?: 'draft' | 'issued' | 'paid' | 'void' | 'archived' | 'sent' | 'cancelled';
  issuedSnapshot?: InvoiceSnapshot;
  snapshot?: InvoiceSnapshot;
  notes?: string;
  createdAt?: number;
  updatedAt?: number;
  created_at?: string | number;
  due_date?: string | number;
}

/**
 * Payment types
 */
export interface Payment {
  _id?: string;
  id?: string;
  invoice: string | Invoice;
  amount: number | string;
  amount_paid?: number | string;
  amount_due?: number | string;
  currency?: string;
  method?: 'card' | 'cash' | 'bank_transfer' | 'check';
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  statusVersion?: number;
  paid_on?: string | number;
  processedAt?: string | number;
  refundedAt?: string | number;
  createdAt?: number | string;
  updatedAt?: number | string;
}

/**
 * Pagination types
 */
export interface PaginationParams {
  page: number;
  limit: number;
  sort?: string;
  order?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}
