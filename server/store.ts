import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  EXPENSE_CATEGORIES,
  type BudgetLimit,
  type BudgetProgressItem,
  type CategoryBreakdownItem,
  type DashboardSummary,
  type ExpenseCategory,
  type Transaction,
  type TransactionInput,
} from '../src/types/finance.ts';

interface LedgerData {
  version: 3;
  currency: 'INR';
  transactions: Transaction[];
  budgets: BudgetLimit[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'ledger.json');

let writeQueue: Promise<void> = Promise.resolve();
let memoryCache: LedgerData | null = null;

function createEmptyLedgerData(): LedgerData {
  return {
    version: 3,
    currency: 'INR',
    transactions: [],
    budgets: [],
  };
}

async function persistData(data: LedgerData): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempPath = `${STORE_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  const payload = JSON.stringify(data, null, 2);
  await fs.writeFile(tempPath, payload, 'utf8');
  await fs.rename(tempPath, STORE_PATH);
}

async function loadData(): Promise<LedgerData> {
  if (memoryCache) return memoryCache;

  try {
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LedgerData>;
    if (
      parsed.version === 3 &&
      parsed.currency === 'INR' &&
      Array.isArray(parsed.transactions) &&
      Array.isArray(parsed.budgets)
    ) {
      memoryCache = {
        version: 3,
        currency: 'INR',
        transactions: parsed.transactions,
        budgets: parsed.budgets,
      };
      return memoryCache;
    }
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code !== 'ENOENT') {
      console.error('Failed to read ledger store, re-initializing:', err);
    }
  }

  const empty = createEmptyLedgerData();
  memoryCache = empty;
  await persistData(empty);
  return memoryCache;
}

function enqueueMutation<T>(fn: (data: LedgerData) => Promise<T> | T): Promise<T> {
  const resultPromise = writeQueue.then(async () => {
    const data = await loadData();
    const result = await fn(data);
    await persistData(data);
    return result;
  });
  writeQueue = resultPromise.then(
    () => undefined,
    () => undefined
  );
  return resultPromise;
}

export interface TransactionQuery {
  month?: string;
  startDate?: string;
  endDate?: string;
  category?: string;
  type?: 'income' | 'expense';
  search?: string;
}

export async function listTransactions(query: TransactionQuery = {}): Promise<Transaction[]> {
  const data = await loadData();
  const searchLower = query.search?.trim().toLowerCase() ?? '';

  return data.transactions
    .filter((tx) => {
      if (query.month && !tx.date.startsWith(`${query.month}-`)) return false;
      if (query.startDate && tx.date < query.startDate) return false;
      if (query.endDate && tx.date > query.endDate) return false;
      if (query.category && tx.category !== query.category) return false;
      if (query.type && tx.type !== query.type) return false;
      if (searchLower) {
        const haystack = `${tx.category} ${tx.notes} ${tx.date} ${tx.type}`.toLowerCase();
        if (!haystack.includes(searchLower)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export async function createTransaction(input: TransactionInput): Promise<Transaction> {
  return enqueueMutation((data) => {
    const now = new Date().toISOString();
    const created: Transaction = {
      id: `tx_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    data.transactions.push(created);
    return created;
  });
}

export async function bulkCreateTransactions(inputs: TransactionInput[]): Promise<Transaction[]> {
  return enqueueMutation((data) => {
    const now = new Date().toISOString();
    const createdList: Transaction[] = inputs.map((input) => ({
      id: `tx_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
      ...input,
      createdAt: now,
      updatedAt: now,
    }));
    data.transactions.push(...createdList);
    return createdList;
  });
}

export async function updateTransaction(
  id: string,
  input: TransactionInput
): Promise<Transaction | null> {
  return enqueueMutation((data) => {
    const index = data.transactions.findIndex((tx) => tx.id === id);
    if (index === -1) return null;
    const existing = data.transactions[index];
    const updated: Transaction = {
      ...existing,
      ...input,
      updatedAt: new Date().toISOString(),
    };
    data.transactions[index] = updated;
    return updated;
  });
}

export async function deleteTransaction(id: string): Promise<boolean> {
  return enqueueMutation((data) => {
    const initialLength = data.transactions.length;
    data.transactions = data.transactions.filter((tx) => tx.id !== id);
    return data.transactions.length < initialLength;
  });
}

export async function listBudgets(month: string): Promise<BudgetLimit[]> {
  const data = await loadData();
  return data.budgets.filter((b) => b.month === month);
}

export async function upsertBudget(
  month: string,
  category: ExpenseCategory,
  limit: number
): Promise<BudgetLimit | null> {
  return enqueueMutation((data) => {
    const existingIdx = data.budgets.findIndex(
      (b) => b.month === month && b.category === category
    );

    if (limit === 0) {
      if (existingIdx !== -1) {
        data.budgets.splice(existingIdx, 1);
      }
      return null;
    }

    const entry: BudgetLimit = { month, category, limit };
    if (existingIdx !== -1) {
      data.budgets[existingIdx] = entry;
    } else {
      data.budgets.push(entry);
    }
    return entry;
  });
}

export async function deleteBudget(
  month: string,
  category: ExpenseCategory
): Promise<boolean> {
  return enqueueMutation((data) => {
    const initialLength = data.budgets.length;
    data.budgets = data.budgets.filter(
      (b) => !(b.month === month && b.category === category)
    );
    return data.budgets.length < initialLength;
  });
}

export async function getDashboardSummary(month: string): Promise<DashboardSummary> {
  const data = await loadData();

  let totalBalance = 0;
  let monthlyIncome = 0;
  let monthlyExpenses = 0;

  const expenseMap = new Map<ExpenseCategory, { amount: number; count: number }>();

  for (const tx of data.transactions) {
    if (tx.type === 'income') {
      totalBalance += tx.amount;
      if (tx.date.startsWith(`${month}-`)) {
        monthlyIncome += tx.amount;
      }
    } else {
      totalBalance -= tx.amount;
      if (tx.date.startsWith(`${month}-`)) {
        monthlyExpenses += tx.amount;
        const cat = tx.category as ExpenseCategory;
        const prev = expenseMap.get(cat) ?? { amount: 0, count: 0 };
        expenseMap.set(cat, {
          amount: Math.round((prev.amount + tx.amount) * 100) / 100,
          count: prev.count + 1,
        });
      }
    }
  }

  totalBalance = Math.round(totalBalance * 100) / 100;
  monthlyIncome = Math.round(monthlyIncome * 100) / 100;
  monthlyExpenses = Math.round(monthlyExpenses * 100) / 100;
  const monthlyNet = Math.round((monthlyIncome - monthlyExpenses) * 100) / 100;

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(expenseMap.entries())
    .map(([category, stats]) => ({
      category,
      amount: stats.amount,
      count: stats.count,
      percentage:
        monthlyExpenses > 0
          ? Math.round((stats.amount / monthlyExpenses) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const monthBudgets = data.budgets.filter((b) => b.month === month);
  const budgetByCategory = new Map<ExpenseCategory, number>();
  for (const b of monthBudgets) {
    budgetByCategory.set(b.category, b.limit);
  }

  const budgetProgress: BudgetProgressItem[] = [];
  let totalBudgetLimit = 0;
  let totalBudgetSpent = 0;

  for (const category of EXPENSE_CATEGORIES) {
    const limit = budgetByCategory.get(category);
    if (limit === undefined || limit <= 0) continue;
    const spent = expenseMap.get(category)?.amount ?? 0;
    const remaining = Math.round((limit - spent) * 100) / 100;
    const percentUsed = Math.round((spent / limit) * 1000) / 10;
    const status: BudgetProgressItem['status'] =
      spent > limit ? 'exceeded' : percentUsed >= 80 ? 'warning' : 'healthy';

    totalBudgetLimit += limit;
    totalBudgetSpent += spent;

    budgetProgress.push({
      category,
      limit,
      spent,
      remaining,
      percentUsed,
      status,
    });
  }

  budgetProgress.sort((a, b) => b.percentUsed - a.percentUsed);

  return {
    month,
    totalBalance,
    monthlyIncome,
    monthlyExpenses,
    monthlyNet,
    totalBudgetLimit: Math.round(totalBudgetLimit * 100) / 100,
    totalBudgetSpent: Math.round(totalBudgetSpent * 100) / 100,
    categoryBreakdown,
    budgetProgress,
  };
}
