const FLUTTERWAVE_BASE_URL = 'https://api.flutterwave.com/v3';

interface FlwCustomer {
  email: string;
  name: string;
}

interface FlwCustomizations {
  title: string;
  description: string;
  logo: string;
}

interface FlwMeta {
  order_id: string;
  product_id: string;
  seller_id: string;
}

interface CreatePaymentRequest {
  tx_ref: string;
  amount: number;
  currency: string;
  redirect_url: string;
  customer: FlwCustomer;
  customizations: FlwCustomizations;
  meta?: FlwMeta;
}

interface CreatePaymentResponse {
  status: string;
  message: string;
  data: {
    link: string;
  };
}

interface VerifyTransactionResponse {
  status: string;
  message: string;
  data: {
    id: number;
    tx_ref: string;
    amount: number;
    currency: string;
    status: 'successful' | 'failed' | string;
    customer: {
      email: string;
      name: string;
    };
  };
}

interface FlwErrorResponse {
  status: string;
  message: string;
  code: string;
}

async function flwFetch<T>(
  endpoint: string,
  options: RequestInit & { idempotencyKey?: string } = {}
): Promise<T> {
  const secretKey = process.env.FLW_SECRET_KEY;

  if (!secretKey) {
    throw new Error('FLW_SECRET_KEY is not set');
  }

  const headers: HeadersInit = {
    Authorization: `Bearer ${secretKey}`,
    'Content-Type': 'application/json',
  };

  if (options.idempotencyKey) {
    headers['XA-Idempotency-Key'] = options.idempotencyKey;
  }

  const { idempotencyKey: _idempotencyKey, ...fetchOptions } = options;

  const response = await fetch(`${FLUTTERWAVE_BASE_URL}${endpoint}`, {
    ...fetchOptions,
    headers: {
      ...headers,
      ...fetchOptions.headers,
    },
  });

  if (!response.ok) {
    const errorBody = (await response.json()) as FlwErrorResponse;
    throw new FlwApiError(
      errorBody.message || `Flutterwave API error: ${response.status}`,
      response.status,
      errorBody.code
    );
  }

  return response.json() as Promise<T>;
}

export class FlwApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly code?: string
  ) {
    super(message);
    this.name = 'FlwApiError';
  }
}

export const flw = {
  createPayment(request: CreatePaymentRequest): Promise<CreatePaymentResponse> {
    return flwFetch<CreatePaymentResponse>('/payments', {
      method: 'POST',
      body: JSON.stringify(request),
      idempotencyKey: request.tx_ref,
    });
  },

  verifyTransaction(transactionId: number): Promise<VerifyTransactionResponse> {
    return flwFetch<VerifyTransactionResponse>(
      `/transactions/${transactionId}/verify`
    );
  },
};

export type {
  CreatePaymentRequest,
  CreatePaymentResponse,
  VerifyTransactionResponse,
  FlwCustomer,
  FlwCustomizations,
  FlwMeta,
};