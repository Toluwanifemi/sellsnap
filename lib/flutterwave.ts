const FLUTTERWAVE_BASE_URL = 'https://api.flutterwave.com/v3';

type FlwCustomer = {
  email: string;
  name: string;
};

type FlwCustomizations = {
  title: string;
  description: string;
  logo: string;
};

type FlwMeta = {
  order_id: string;
  product_id: string;
  seller_id: string;
};

type CreatePaymentRequest = {
  tx_ref: string;
  amount: number;
  currency: string;
  redirect_url: string;
  customer: FlwCustomer;
  customizations: FlwCustomizations;
  meta?: FlwMeta;
};

type CreatePaymentResponse = {
  status: string;
  message: string;
  data: {
    link: string;
  };
};

type VerifyTransactionResponse = {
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
};

type FlwErrorResponse = {
  status: string;
  message: string;
  code: string;
};

async function flwFetch<T>(
  endpoint: string,
  options: RequestInit & { idempotencyKey?: string } = {}
): Promise<T> {
  const secretKey = process.env.FLW_SECRET_KEY;

  if (!secretKey) {
    throw new Error('FLW_SECRET_KEY is not set');
  }

  const headers: Record<string, string> = {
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
      ...(fetchOptions.headers as Record<string, string>),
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

type TransactionsListResponse = {
  status: string;
  message: string;
  data: VerifyTransactionResponse['data'][];
  meta?: {
    page_info?: {
      total: number;
      current_page: number;
      total_pages: number;
    };
  };
};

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

  async verifyTransactionByTxRef(txRef: string): Promise<VerifyTransactionResponse> {
    const encodedTxRef = encodeURIComponent(txRef);
    let page = 1;
    let totalPages = 1;

    while (page <= totalPages) {
      const response = await flwFetch<TransactionsListResponse>(
        `/transactions?tx_ref=${encodedTxRef}&page=${page}`
      );

      const transaction = response.data.find(t => t.tx_ref === txRef);
      if (transaction) {
        return {
          status: response.status,
          message: response.message,
          data: transaction,
        };
      }

      totalPages = response.meta?.page_info?.total_pages ?? 1;
      page++;
    }

    throw new Error(`Transaction not found for tx_ref: ${txRef}`);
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
