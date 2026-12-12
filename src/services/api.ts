import type {
  BudgetLimit,
  DashboardSummary,
  ExpenseCategory,
  Transaction,
  TransactionFilters,
  TransactionInput,
} from '../types/finance';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
    ...init,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof (payload as { error?: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return payload as T;
}

function buildFilterParams(filters: TransactionFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.month) params.set('month', filters.month);
  if (filters.startDate) params.set('startDate', filters.startDate);
  if (filters.endDate) params.set('endDate', filters.endDate);
  if (filters.category && filters.category !== 'all') params.set('category', filters.category);
  if (filters.type && filters.type !== 'all') params.set('type', filters.type);
  if (filters.search?.trim()) params.set('search', filters.search.trim());
  return params;
}

export const summaryApi = {
  get(month: string): Promise<DashboardSummary> {
    const params = new URLSearchParams({ month });
    return requestJson<DashboardSummary>(`/api/summary?${params.toString()}`);
  },
};

export const transactionsApi = {
  async list(filters: TransactionFilters = {}): Promise<Transaction[]> {
    const params = buildFilterParams(filters);
    const qs = params.toString();
    const res = await requestJson<{ transactions: Transaction[] }>(
      `/api/transactions${qs ? `?${qs}` : ''}`
    );
    return res.transactions;
  },

  async create(input: TransactionInput): Promise<Transaction> {
    const res = await requestJson<{ transaction: Transaction }>('/api/transactions', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.transaction;
  },

  async update(id: string, input: TransactionInput): Promise<Transaction> {
    const res = await requestJson<{ transaction: Transaction }>(
      `/api/transactions/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(input),
      }
    );
    return res.transaction;
  },

  async remove(id: string): Promise<void> {
    await requestJson<void>(`/api/transactions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  getExportUrl(filters: TransactionFilters = {}): string {
    const params = buildFilterParams(filters);
    const qs = params.toString();
    return `/api/transactions/export${qs ? `?${qs}` : ''}`;
  },

  async importCsv(csv: string): Promise<{ importedCount: number; skippedCount: number }> {
    return requestJson<{ importedCount: number; skippedCount: number }>(
      '/api/transactions/import',
      {
        method: 'POST',
        body: JSON.stringify({ csv }),
      }
    );
  },
};

export const budgetsApi = {
  async list(month: string): Promise<BudgetLimit[]> {
    const params = new URLSearchParams({ month });
    const res = await requestJson<{ month: string; budgets: BudgetLimit[] }>(
      `/api/budgets?${params.toString()}`
    );
    return res.budgets;
  },

  async save(month: string, category: ExpenseCategory, limit: number): Promise<BudgetLimit | null> {
    const res = await requestJson<{ budget: BudgetLimit | null }>('/api/budgets', {
      method: 'PUT',
      body: JSON.stringify({ month, category, limit }),
    });
    return res.budget;
  },

  async remove(month: string, category: ExpenseCategory): Promise<void> {
    await requestJson<void>(
      `/api/budgets/${encodeURIComponent(month)}/${encodeURIComponent(category)}`,
      { method: 'DELETE' }
    );
  },
};
