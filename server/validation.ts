import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type CategoryName,
  type ExpenseCategory,
  type Transaction,
  type TransactionInput,
  type TransactionType,
} from '../src/types/finance.ts';

const EXPENSE_CATEGORY_SET = new Set<string>(EXPENSE_CATEGORIES);
const INCOME_CATEGORY_SET = new Set<string>(INCOME_CATEGORIES);
const ALL_CATEGORY_SET = new Set<string>([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]);

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_KEY_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

export function isValidId(id: unknown): id is string {
  return typeof id === 'string' && SAFE_ID_RE.test(id);
}

export function isValidMonthKey(month: unknown): month is string {
  return typeof month === 'string' && MONTH_KEY_RE.test(month);
}

export function isValidIsoDate(dateStr: unknown): dateStr is string {
  if (typeof dateStr !== 'string') return false;
  const match = ISO_DATE_RE.exec(dateStr);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1970 || year > 2100) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function isValidExpenseCategory(category: unknown): category is ExpenseCategory {
  return typeof category === 'string' && EXPENSE_CATEGORY_SET.has(category);
}

export function isValidCategoryForType(category: unknown, type: TransactionType): category is CategoryName {
  if (typeof category !== 'string') return false;
  return type === 'income'
    ? INCOME_CATEGORY_SET.has(category)
    : EXPENSE_CATEGORY_SET.has(category);
}

export function isValidAnyCategory(category: unknown): category is CategoryName {
  return typeof category === 'string' && ALL_CATEGORY_SET.has(category);
}

export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function validateTransactionInput(
  body: unknown
): { ok: true; data: TransactionInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const record = body as Record<string, unknown>;

  const rawType = record.type;
  if (rawType !== 'income' && rawType !== 'expense') {
    return { ok: false, error: 'Transaction type must be "income" or "expense".' };
  }

  const rawAmount = typeof record.amount === 'string' ? Number(record.amount) : record.amount;
  if (typeof rawAmount !== 'number' || !Number.isFinite(rawAmount) || Number.isNaN(rawAmount)) {
    return { ok: false, error: 'Amount must be a valid finite number.' };
  }
  if (rawAmount <= 0 || rawAmount > 1_000_000_000) {
    return { ok: false, error: 'Amount must be greater than 0 and under 1,000,000,000.' };
  }
  const amount = Math.round(rawAmount * 100) / 100;

  if (!isValidCategoryForType(record.category, rawType)) {
    return {
      ok: false,
      error: `Category "${String(record.category ?? '')}" is not valid for ${rawType} transactions.`,
    };
  }

  if (!isValidIsoDate(record.date)) {
    return { ok: false, error: 'Date must be a valid YYYY-MM-DD calendar date.' };
  }

  const notes = sanitizeText(record.notes ?? '', 300);

  return {
    ok: true,
    data: {
      amount,
      type: rawType,
      category: record.category,
      date: record.date,
      notes,
    },
  };
}

export function validateBudgetInput(
  body: unknown
): { ok: true; data: { month: string; category: ExpenseCategory; limit: number } } | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const record = body as Record<string, unknown>;

  if (!isValidMonthKey(record.month)) {
    return { ok: false, error: 'Month must be in YYYY-MM format.' };
  }

  if (!isValidExpenseCategory(record.category)) {
    return { ok: false, error: 'Budget category must be a valid expense category.' };
  }

  const rawLimit = typeof record.limit === 'string' ? Number(record.limit) : record.limit;
  if (typeof rawLimit !== 'number' || !Number.isFinite(rawLimit) || Number.isNaN(rawLimit)) {
    return { ok: false, error: 'Budget limit must be a valid finite number.' };
  }
  if (rawLimit < 0 || rawLimit > 1_000_000_000) {
    return { ok: false, error: 'Budget limit must be non-negative and under 1,000,000,000.' };
  }

  return {
    ok: true,
    data: {
      month: record.month,
      category: record.category,
      limit: Math.round(rawLimit * 100) / 100,
    },
  };
}

/**
 * Escapes a single CSV cell per RFC-4180 and neutralizes spreadsheet formula injection.
 */
function escapeCsvCell(value: string | number): string {
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str) && !/^-?\d+(\.\d+)?$/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeTransactionsToCsv(transactions: Transaction[]): string {
  const header = ['Date', 'Type', 'Category', 'Amount (INR)', 'Notes'];
  const rows = transactions.map((tx) => [
    escapeCsvCell(tx.date),
    escapeCsvCell(tx.type === 'income' ? 'Income' : 'Expense'),
    escapeCsvCell(tx.category),
    escapeCsvCell(tx.type === 'income' ? tx.amount.toFixed(2) : (-tx.amount).toFixed(2)),
    escapeCsvCell(tx.notes),
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
}

function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}

function normalizeDateCell(raw: string): string | null {
  const trimmed = raw.trim();
  if (isValidIsoDate(trimmed)) return trimmed;
  // Support DD/MM/YYYY or DD-MM-YYYY (common in Indian bank/expense CSVs)
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  if (dmy) {
    const iso = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    if (isValidIsoDate(iso)) return iso;
  }
  return null;
}

function matchCategory(raw: string, type: TransactionType): CategoryName {
  const normalized = raw.trim().toLowerCase();
  const list = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const found = list.find((c) => c.toLowerCase() === normalized);
  if (found) return found;
  return type === 'income' ? 'Other Income' : 'Other';
}

export function parseCsvTransactions(
  csvText: string
): { valid: TransactionInput[]; skipped: number; error?: string } {
  if (typeof csvText !== 'string' || !csvText.trim()) {
    return { valid: [], skipped: 0, error: 'CSV file is empty.' };
  }

  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    return {
      valid: [],
      skipped: 0,
      error: 'CSV must include a header row and at least one transaction row.',
    };
  }

  if (rows.length - 1 > 1000) {
    return {
      valid: [],
      skipped: 0,
      error: 'Import is limited to 1,000 transactions per file.',
    };
  }

  const headers = rows[0].map((h) => h.toLowerCase().trim());
  const dateIdx = headers.findIndex((h) => h.includes('date'));
  const typeIdx = headers.findIndex((h) => h === 'type' || h.includes('type'));
  const categoryIdx = headers.findIndex((h) => h.includes('category'));
  const amountIdx = headers.findIndex((h) => h.includes('amount') || h.includes('inr') || h.includes('rs'));
  const notesIdx = headers.findIndex(
    (h) => h.includes('note') || h.includes('memo') || h.includes('description') || h.includes('particular')
  );

  if (dateIdx === -1 || amountIdx === -1) {
    return {
      valid: [],
      skipped: 0,
      error: 'CSV header must include at least "Date" and "Amount" columns.',
    };
  }

  const valid: TransactionInput[] = [];
  let skipped = 0;

  for (let i = 1; i < rows.length; i++) {
    const cells = rows[i];
    const date = normalizeDateCell(cells[dateIdx] ?? '');
    const rawAmountStr = (cells[amountIdx] ?? '').replace(/[₹$,\s]/g, '');
    const numericAmount = Number(rawAmountStr);

    if (!date || !Number.isFinite(numericAmount) || numericAmount === 0) {
      skipped++;
      continue;
    }

    const rawType = typeIdx !== -1 ? (cells[typeIdx] ?? '').toLowerCase().trim() : '';
    let type: TransactionType;
    if (rawType === 'income' || rawType === 'credit' || rawType === 'cr') {
      type = 'income';
    } else if (rawType === 'expense' || rawType === 'debit' || rawType === 'dr') {
      type = 'expense';
    } else {
      type = numericAmount < 0 ? 'expense' : 'income';
    }

    const absAmount = Math.round(Math.abs(numericAmount) * 100) / 100;
    if (absAmount <= 0 || absAmount > 1_000_000_000) {
      skipped++;
      continue;
    }

    const category = matchCategory(categoryIdx !== -1 ? cells[categoryIdx] ?? '' : '', type);
    const notes = sanitizeText(notesIdx !== -1 ? cells[notesIdx] ?? '' : '', 300);

    valid.push({
      date,
      type,
      category,
      amount: absAmount,
      notes,
    });
  }

  return { valid, skipped };
}
