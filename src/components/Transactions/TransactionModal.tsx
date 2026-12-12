import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  getTodayDateString,
  parsePositiveAmount,
  type CategoryName,
  type Transaction,
  type TransactionInput,
  type TransactionType,
} from '../../types/finance';

interface TransactionModalProps {
  open: boolean;
  editingTransaction: Transaction | null;
  defaultType?: TransactionType;
  defaultMonth?: string;
  onClose: () => void;
  onSubmit: (input: TransactionInput, editId?: string) => Promise<void>;
}

function getDefaultDateForMonth(monthKey?: string): string {
  const today = getTodayDateString();
  if (!monthKey || today.startsWith(`${monthKey}-`)) {
    return today;
  }
  return `${monthKey}-01`;
}

export function TransactionModal({
  open,
  editingTransaction,
  defaultType = 'expense',
  defaultMonth,
  onClose,
  onSubmit,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(defaultType);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<CategoryName>('Groceries');
  const [date, setDate] = useState(getTodayDateString());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;

    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmount(editingTransaction.amount.toFixed(2));
      setCategory(editingTransaction.category);
      setDate(editingTransaction.date);
      setNotes(editingTransaction.notes);
    } else {
      setType(defaultType);
      setAmount('');
      setCategory(defaultType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[1]);
      setDate(getDefaultDateForMonth(defaultMonth));
      setNotes('');
    }
    setError(null);
  }, [open, editingTransaction, defaultType, defaultMonth]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  function handleTypeSwitch(nextType: TransactionType) {
    setType(nextType);
    const nextList = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!(nextList as readonly string[]).includes(category)) {
      setCategory(nextList[0]);
    }
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    const parsedAmount = parsePositiveAmount(amount);
    if (!parsedAmount.valid) {
      setError(parsedAmount.error ?? 'Please enter a valid positive amount.');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Please select a valid date.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await onSubmit(
        {
          amount: parsedAmount.value,
          type,
          category,
          date,
          notes: notes.trim(),
        },
        editingTransaction?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save transaction.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transaction-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md bg-[#111827] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <h2
            id="transaction-modal-title"
            className="text-base font-semibold text-slate-50"
          >
            {editingTransaction ? 'Edit Transaction' : 'New Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="p-2 -mr-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Type toggle */}
          <div>
            <span className="block text-xs font-medium text-slate-400 mb-1.5">
              Type
            </span>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0b101b] border border-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => handleTypeSwitch('expense')}
                className={`py-2 px-3 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  type === 'expense'
                    ? 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/35'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => handleTypeSwitch('income')}
                className={`py-2 px-3 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  type === 'income'
                    ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/35'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Income
              </button>
            </div>
          </div>

          {/* Amount */}
          <div>
            <label
              htmlFor="tx-amount"
              className="block text-xs font-medium text-slate-400 mb-1.5"
            >
              Amount (INR)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-sm">
                ₹
              </span>
              <input
                id="tx-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === '-' || e.key === 'e' || e.key === 'E' || e.key === '+') {
                    e.preventDefault();
                  }
                }}
                className="w-full h-11 pl-8 pr-3 text-base font-mono tabular-nums bg-[#0b101b] border border-slate-700/90 rounded-lg text-slate-50 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-slate-500"
                required
                autoFocus
              />
            </div>
          </div>

          {/* Category + Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="tx-category"
                className="block text-xs font-medium text-slate-400 mb-1.5"
              >
                Category
              </label>
              <select
                id="tx-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryName)}
                className="w-full h-11 px-3 text-sm bg-[#0b101b] border border-slate-700/90 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-slate-500"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="block text-xs font-medium text-slate-400 mb-1.5"
              >
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setError(null);
                }}
                className="w-full h-11 px-3 text-sm font-mono tabular-nums bg-[#0b101b] border border-slate-700/90 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-slate-500"
                required
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="tx-notes"
                className="block text-xs font-medium text-slate-400"
              >
                Notes
              </label>
              <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                {notes.length}/300
              </span>
            </div>
            <textarea
              id="tx-notes"
              rows={3}
              maxLength={300}
              placeholder="Merchant, UPI memo, or note"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#0b101b] border border-slate-700/90 rounded-lg text-slate-100 placeholder:text-slate-600 resize-none focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-slate-500"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 text-xs font-medium text-rose-300 bg-rose-500/12 border border-rose-500/30 rounded-lg"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 min-h-[40px] text-sm font-medium text-slate-300 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 min-h-[40px] text-sm font-semibold text-slate-950 bg-slate-100 hover:bg-white disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {submitting
                ? 'Saving…'
                : editingTransaction
                ? 'Save Changes'
                : 'Add Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
