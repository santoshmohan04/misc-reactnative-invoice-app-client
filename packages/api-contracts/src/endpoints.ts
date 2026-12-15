export const API_ENDPOINTS = {
  user: {
    login: '/user/login',
    register: '/user/register',
    profile: '/user/user',
    edit: '/user/edit',
    logout: '/user/logout',
    refreshPrimary: '/user/refresh',
    refreshFallback: '/auth/refresh',
    passwordResetRequest: '/user/password-reset/request',
    passwordResetConfirm: '/user/password-reset/confirm',
    changePassword: '/user/change-password',
  },
  invoice: {
    all: '/invoice/all',
    create: '/invoice/create',
    edit: '/invoice/edit',
    send: '/invoice/send',
    detail: (invoiceId: string) => `/invoice/${invoiceId}`,
    delivery: (invoiceId: string) => `/invoice/${invoiceId}/delivery`,
    status: (invoiceId: string) => `/invoice/${invoiceId}/status`,
  },
  customer: {
    all: '/customer/all',
    create: '/customer/create',
    edit: '/customer/edit',
  },
  item: {
    all: '/item/all',
    create: '/item/create',
    edit: '/item/edit',
  },
  payment: {
    create: '/api/payment/create',
    all: '/api/payment/all',
    detail: (paymentId: string) => `/api/payment/${paymentId}`,
    status: (status: string) => `/api/payment/status/${status}`,
    updateStatus: (paymentId: string) => `/api/payment/${paymentId}/status`,
    statistics: '/api/payment/statistics/overview',
    invoiceHistory: (invoiceId: string) => `/api/invoice/${invoiceId}/payments`,
  },
} as const;

export type ApiEndpointGroup = keyof typeof API_ENDPOINTS;
