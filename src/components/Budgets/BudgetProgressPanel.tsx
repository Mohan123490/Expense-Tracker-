import { useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  CATEGORY_STYLES,
  EXPENSE_CATEGORIES,
  formatCurrency,
  formatMonthLabel,
  parseNonNegativeAmount,
  type BudgetProgressItem,
  type ExpenseCategory,
} from '../../types/finance';

interface BudgetProgressPanelProps {
  items: BudgetProgressItem[];
  totalLimit: number;
  totalSpent: number;
  month: string;
  loading: boolean;
  onSaveBudget: (category: ExpenseCategory, limit: number) => Promise<void>;
  onDeleteBudget: (category: ExpenseCategory) => Promise<void>;
}

export function BudgetProgressPanel({
  items,
  totalLimit,
  totalSpent,
  month,
  loading,
  onSaveBudget,
  onDeleteBudget,
}: BudgetProgressPanelProps) {
  const [editingCategory, setEditingCategory] = useState<ExpenseCategory | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingCategory, setSavingCategory] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newCategory, setNewCategory] = useState<ExpenseCategory>('Other');
  const [newLimit, setNewLimit] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  const budgetedSet = new Set(items.map((item) => item.category));
  const unbudgetedCategories = EXPENSE_CATEGORIES.filter((cat) => !budgetedSet.has(cat));

  const monthLabel = formatMonthLabel(month);
  const totalRemaining = totalLimit - totalSpent;
  const overallPercent =
    totalLimit > 0 ? Math.min(100, Math.round((totalSpent / totalLimit) * 100)) : 0;

  function openAddForm() {
    const firstAvailable = unbudgetedCategories[0] ?? EXPENSE_CATEGORIES[0];
    setNewCategory(firstAvailable);
    setNewLimit('');
    setAddError(null);
    setShowAddForm(true);
  }

  function startEditing(item: BudgetProgressItem) {
    setEditingCategory(item.category);
    setEditValue(String(item.limit));
    setEditError(null);
  }

  function cancelEditing() {
    setEditingCategory(null);
    setEditValue('');
    setEditError(null);
  }

  async function handleSaveInline(e: FormEvent, category: ExpenseCategory) {
    e.preventDefault();
    const parsed = parseNonNegativeAmount(editValue);
    if (!parsed.valid) {
      setEditError(parsed.error ?? 'Invalid limit.');
      return;
    }
    if (parsed.value === 0) {
      setEditError('Enter a limit greater than ₹0, or remove the budget.');
      return;
    }

    setSavingCategory(category);
    setEditError(null);
    try {
      await onSaveBudget(category, parsed.value);
      setEditingCategory(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update budget.');
    } finally {
      setSavingCategory(null);
    }
  }

  async function handleAddBudget(e: FormEvent) {
    e.preventDefault();
    const parsed = parseNonNegativeAmount(newLimit);
    if (!parsed.valid || parsed.value <= 0) {
      setAddError(parsed.error ?? 'Enter a monthly limit greater than ₹0.');
      return;
    }

    setSavingCategory(newCategory);
    setAddError(null);
    try {
      await onSaveBudget(newCategory, parsed.value);
      setShowAddForm(false);
      setNewLimit('');
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Failed to save budget.');
    } finally {
      setSavingCategory(null);
    }
  }

  async function handleRemove(category: ExpenseCategory) {
    setSavingCategory(category);
    try {
      await onDeleteBudget(category);
      if (editingCategory === category) {
        setEditingCategory(null);
      }
    } finally {
      setSavingCategory(null);
    }
  }

  return (
    <section
      id="budgets"
      aria-label="Monthly category budgets"
      className="bg-[#111827] border border-slate-800/90 rounded-2xl p-6 flex flex-col h-full"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <h2 className="text-base font-semibold text-slate-50">
            Monthly Budgets
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {monthLabel} limits · Spent vs. remaining
          </p>
        </div>

        {unbudgetedCategories.length > 0 && !showAddForm && (
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-slate-200 bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Set Budget</span>
          </button>
        )}
      </div>

      {/* Add new category budget inline form */}
      {showAddForm && (
        <form
          onSubmit={handleAddBudget}
          className="mb-5 p-4 bg-[#0b101b] border border-slate-800 rounded-xl space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">
              Add Limit for {monthLabel}
            </span>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              aria-label="Close budget form"
              className="p-1 text-slate-400 hover:text-slate-100 rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="new-budget-category"
                className="block text-xs font-medium text-slate-400 mb-1"
              >
                Category
              </label>
              <select
                id="new-budget-category"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as ExpenseCategory)}
                className="w-full h-9 px-2.5 text-sm bg-[#111827] border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-400"
              >
                {unbudgetedCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="new-budget-limit"
                className="block text-xs font-medium text-slate-400 mb-1"
              >
                Monthly Limit (INR)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-mono">
                  ₹
                </span>
                <input
                  id="new-budget-limit"
                  type="number"
                  inputMode="decimal"
                  step="1"
                  min="1"
                  placeholder="5000"
                  value={newLimit}
                  onChange={(e) => {
                    setNewLimit(e.target.value);
                    setAddError(null);
                  }}
                  className="w-full h-9 pl-7 pr-2.5 text-sm font-mono tabular-nums bg-[#111827] border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-400"
                  required
                />
              </div>
            </div>
          </div>

          {addError && (
            <p role="alert" className="text-xs text-rose-400 font-medium">
              {addError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-slate-100 rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingCategory !== null}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-slate-100 hover:bg-white disabled:opacity-50 rounded-md cursor-pointer"
            >
              {savingCategory ? 'Saving…' : 'Save Limit'}
            </button>
          </div>
        </form>
      )}

      {/* Overall monthly budget utilization bar */}
      {totalLimit > 0 && (
        <div className="pb-5 mb-5 border-b border-slate-800/80">
          <div className="flex items-baseline justify-between gap-2 text-xs mb-2">
            <span className="font-medium text-slate-300">Overall Budget</span>
            <span className="font-mono tabular-nums text-slate-100 font-medium">
              {formatCurrency(totalSpent)}{' '}
              <span className="text-slate-500 font-normal">
                / {formatCurrency(totalLimit)}
              </span>
            </span>
          </div>
          <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-200 ${
                totalSpent > totalLimit
                  ? 'bg-rose-500'
                  : overallPercent >= 80
                  ? 'bg-amber-400'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.min(100, overallPercent)}%` }}
            />
          </div>
          <div className="flex items-center justify-between mt-2 text-xs">
            <span className="text-slate-500 font-mono tabular-nums">
              {overallPercent}% used
            </span>
            <span
              className={`font-mono tabular-nums font-medium ${
                totalRemaining < 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {totalRemaining >= 0
                ? `${formatCurrency(totalRemaining)} remaining`
                : `${formatCurrency(Math.abs(totalRemaining))} over`}
            </span>
          </div>
        </div>
      )}

      {loading && items.length === 0 ? (
        <div className="space-y-4 animate-pulse flex-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-2">
              <div className="flex justify-between">
                <div className="h-4 w-24 bg-slate-800 rounded" />
                <div className="h-4 w-28 bg-slate-800 rounded" />
              </div>
              <div className="h-2 w-full bg-slate-800/70 rounded-full" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4">
          <p className="text-sm font-medium text-slate-100">
            No budgets set for {monthLabel}
          </p>
          <p className="text-xs text-slate-400 mt-1 max-w-xs">
            Add monthly category limits to monitor spending progress and remaining balance.
          </p>
          <button
            type="button"
            onClick={openAddForm}
            className="mt-4 px-4 py-2 text-xs font-semibold text-slate-950 bg-slate-100 hover:bg-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Create First Budget
          </button>
        </div>
      ) : (
        <ul className="space-y-4 overflow-y-auto max-h-[395px] pr-1 flex-1">
          {items.map((item) => {
            const style = CATEGORY_STYLES[item.category];
            const isEditing = editingCategory === item.category;
            const barWidth = Math.min(100, Math.max(0, item.percentUsed));
            const barColor =
              item.status === 'exceeded'
                ? 'bg-rose-500'
                : item.status === 'warning'
                ? 'bg-amber-400'
                : 'bg-emerald-500';
            const statusText =
              item.status === 'exceeded'
                ? 'Over budget'
                : item.status === 'warning'
                ? 'Near limit'
                : 'On track';
            const statusClass =
              item.status === 'exceeded'
                ? 'text-rose-400'
                : item.status === 'warning'
                ? 'text-amber-400'
                : 'text-emerald-400';

            return (
              <li key={item.category} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md border ${style.bgClass} ${style.textClass} ${style.borderClass} whitespace-nowrap`}
                    >
                      {item.category}
                    </span>
                    <span className={`text-xs font-medium ${statusClass} whitespace-nowrap`}>
                      {statusText}
                    </span>
                  </div>

                  {!isEditing ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-mono tabular-nums text-slate-100 font-medium">
                        {formatCurrency(item.spent)}
                        <span className="text-slate-500 font-normal">
                          {' '}
                          / {formatCurrency(item.limit)}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => startEditing(item)}
                        aria-label={`Edit ${item.category} budget limit`}
                        className="p-1.5 text-slate-500 hover:text-slate-100 hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => handleSaveInline(e, item.category)}
                      className="flex items-center gap-1.5 shrink-0"
                    >
                      <div className="relative w-28">
                        <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-mono">
                          ₹
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="1"
                          min="1"
                          value={editValue}
                          onChange={(e) => {
                            setEditValue(e.target.value);
                            setEditError(null);
                          }}
                          aria-label={`Monthly limit for ${item.category}`}
                          className="w-full h-7 pl-5 pr-1.5 text-xs font-mono tabular-nums bg-[#0b101b] border border-slate-700 rounded text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-400"
                          autoFocus
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={savingCategory === item.category}
                        aria-label="Save budget limit"
                        className="p-1 text-emerald-400 hover:bg-emerald-500/15 rounded cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemove(item.category)}
                        disabled={savingCategory === item.category}
                        aria-label={`Remove ${item.category} budget`}
                        className="p-1 text-rose-400 hover:bg-rose-500/15 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={cancelEditing}
                        aria-label="Cancel edit"
                        className="p-1 text-slate-400 hover:bg-slate-800 rounded cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </form>
                  )}
                </div>

                {isEditing && editError && (
                  <p role="alert" className="text-xs text-rose-400">
                    {editError}
                  </p>
                )}

                <div
                  role="progressbar"
                  aria-valuenow={Math.round(item.percentUsed)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${item.category} budget progress`}
                  className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${barColor}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
                  <span>{item.percentUsed.toFixed(0)}% used</span>
                  <span
                    className={
                      item.remaining < 0 ? 'text-rose-400 font-medium' : 'text-slate-400'
                    }
                  >
                    {item.remaining >= 0
                      ? `${formatCurrency(item.remaining)} left`
                      : `${formatCurrency(Math.abs(item.remaining))} over`}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
