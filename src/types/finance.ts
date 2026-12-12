export type TransactionType = 'income' | 'expense';

export const EXPENSE_CATEGORIES = [
  'Housing',
  'Groceries',
  'Dining',
  'Transport',
  'Utilities',
  'Healthcare',
  'Entertainment',
  'Shopping',
  'Subscriptions',
  'Other',
] as const;

export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Investments',
  'Bonus',
  'Other Income',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];
export type CategoryName = ExpenseCategory | IncomeCategory;

export const ALL_CATEGORIES: readonly CategoryName[] = [
  ...EXPENSE_CATEGORIES,
  ...INCOME_CATEGORIES,
];

export interface Transaction {
  id: string;
  amount: number;
  type: TransactionType;
  category: CategoryName;
  date: string; // YYYY-MM-DD
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionInput {
  amount: number;
  type: TransactionType;
  category: CategoryName;
  date: string;
  notes: string;
}

export interface BudgetLimit {
  month: string; // YYYY-MM
  category: ExpenseCategory;
  limit: number;
}

export interface CategoryBreakdownItem {
  category: ExpenseCategory;
  amount: number;
  percentage: number;
  count: number;
}

export interface BudgetProgressItem {
  category: ExpenseCategory;
  limit: number;
  spent: number;
  remaining: number;
  percentUsed: number;
  status: 'healthy' | 'warning' | 'exceeded';
}

export interface DashboardSummary {
  month: string;
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  monthlyNet: number;
  totalBudgetLimit: number;
  totalBudgetSpent: number;
  categoryBreakdown: CategoryBreakdownItem[];
  budgetProgress: BudgetProgressItem[];
}

export interface TransactionFilters {
  startDate?: string;
  endDate?: string;
  category?: string;
  type?: 'all' | TransactionType;
  search?: string;
  month?: string;
}

export interface CategoryStyle {
  hex: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

export const CATEGORY_STYLES: Record<CategoryName, CategoryStyle> = {
  Housing: {
    hex: '#60A5FA',
    bgClass: 'bg-blue-500/12',
    textClass: 'text-blue-300',
    borderClass: 'border-blue-500/25',
  },
  Groceries: {
    hex: '#34D399',
    bgClass: 'bg-emerald-500/12',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-500/25',
  },
  Dining: {
    hex: '#FBBF24',
    bgClass: 'bg-amber-500/12',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-500/25',
  },
  Transport: {
    hex: '#818CF8',
    bgClass: 'bg-indigo-500/12',
    textClass: 'text-indigo-300',
    borderClass: 'border-indigo-500/25',
  },
  Utilities: {
    hex: '#22D3EE',
    bgClass: 'bg-cyan-500/12',
    textClass: 'text-cyan-300',
    borderClass: 'border-cyan-500/25',
  },
  Healthcare: {
    hex: '#FB7185',
    bgClass: 'bg-rose-500/12',
    textClass: 'text-rose-300',
    borderClass: 'border-rose-500/25',
  },
  Entertainment: {
    hex: '#A78BFA',
    bgClass: 'bg-violet-500/12',
    textClass: 'text-violet-300',
    borderClass: 'border-violet-500/25',
  },
  Shopping: {
    hex: '#FB923C',
    bgClass: 'bg-orange-500/12',
    textClass: 'text-orange-300',
    borderClass: 'border-orange-500/25',
  },
  Subscriptions: {
    hex: '#2DD4BF',
    bgClass: 'bg-teal-500/12',
    textClass: 'text-teal-300',
    borderClass: 'border-teal-500/25',
  },
  Other: {
    hex: '#94A3B8',
    bgClass: 'bg-slate-500/15',
    textClass: 'text-slate-300',
    borderClass: 'border-slate-500/30',
  },
  Salary: {
    hex: '#4ADE80',
    bgClass: 'bg-emerald-500/12',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-500/25',
  },
  Freelance: {
    hex: '#2DD4BF',
    bgClass: 'bg-teal-500/12',
    textClass: 'text-teal-300',
    borderClass: 'border-teal-500/25',
  },
  Investments: {
    hex: '#60A5FA',
    bgClass: 'bg-blue-500/12',
    textClass: 'text-blue-300',
    borderClass: 'border-blue-500/25',
  },
  Bonus: {
    hex: '#34D399',
    bgClass: 'bg-emerald-500/12',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-500/25',
  },
  'Other Income': {
    hex: '#94A3B8',
    bgClass: 'bg-slate-500/15',
    textClass: 'text-slate-300',
    borderClass: 'border-slate-500/30',
  },
};

const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const compactCurrencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatCurrency(value: number): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  return currencyFormatter.format(safeValue);
}

export function formatCompactCurrency(value: number): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  if (Math.abs(safeValue) >= 100000) {
    return `₹${(safeValue / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  }
  if (Math.abs(safeValue) >= 1000) {
    return `₹${(safeValue / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return compactCurrencyFormatter.format(safeValue);
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  if (!Number.isInteger(year) || !Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11) {
    return monthKey;
  }
  const date = new Date(year, monthIndex, 1);
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(date);
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const date = new Date(Number(yearStr), Number(monthStr) - 1 + deltaMonths, 1);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatDisplayDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function parsePositiveAmount(raw: string): { valid: boolean; value: number; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, value: 0, error: 'Enter an amount greater than 0.' };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed)) {
    return { valid: false, value: 0, error: 'Amount must be a valid number.' };
  }
  if (parsed <= 0) {
    return { valid: false, value: 0, error: 'Amount must be greater than ₹0.00.' };
  }
  if (parsed > 1_000_000_000) {
    return { valid: false, value: 0, error: 'Amount exceeds the maximum allowed limit.' };
  }
  return { valid: true, value: Math.round(parsed * 100) / 100 };
}

export function parseNonNegativeAmount(raw: string): { valid: boolean; value: number; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, value: 0, error: 'Enter a valid budget limit.' };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed)) {
    return { valid: false, value: 0, error: 'Budget limit must be a valid number.' };
  }
  if (parsed < 0) {
    return { valid: false, value: 0, error: 'Budget limit cannot be negative.' };
  }
  if (parsed > 1_000_000_000) {
    return { valid: false, value: 0, error: 'Budget limit exceeds maximum allowed.' };
  }
  return { valid: true, value: Math.round(parsed * 100) / 100 };
}
