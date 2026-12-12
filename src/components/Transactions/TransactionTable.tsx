import { useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CATEGORY_STYLES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  formatCurrency,
  formatDisplayDate,
  formatMonthLabel,
  type Transaction,
  type TransactionFilters,
  type TransactionType,
} from '../../types/finance';

interface TransactionTableProps {
  transactions: Transaction[];
  loading: boolean;
  selectedMonth: string;
  scopeAllDates: boolean;
  filters: TransactionFilters;
  exportUrl: string;
  onChangeScopeAllDates: (allDates: boolean) => void;
  onUpdateFilters: (patch: Partial<TransactionFilters>) => void;
  onResetFilters: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => Promise<void>;
  onAddTransaction: () => void;
  onImportCsv: (csvText: string) => Promise<void>;
}

export function TransactionTable({
  transactions,
  loading,
  selectedMonth,
  scopeAllDates,
  filters,
  exportUrl,
  onChangeScopeAllDates,
  onUpdateFilters,
  onResetFilters,
  onEdit,
  onDelete,
  onAddTransaction,
  onImportCsv,
}: TransactionTableProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      await onImportCsv(text);
    } finally {
      setImporting(false);
    }
  }

  const hasCustomFilters = Boolean(
    filters.search?.trim() ||
      (filters.category && filters.category !== 'all') ||
      (filters.type && filters.type !== 'all') ||
      filters.startDate ||
      filters.endDate ||
      scopeAllDates
  );

  const filteredTotals = transactions.reduce(
    (acc, tx) => {
      if (tx.type === 'income') {
        acc.income += tx.amount;
      } else {
        acc.expenses += tx.amount;
      }
      return acc;
    },
    { income: 0, expenses: 0 }
  );
  const filteredNet = filteredTotals.income - filteredTotals.expenses;

  async function handleConfirmDelete(id: string) {
    setDeletingId(id);
    try {
      await onDelete(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section
      id="transactions"
      aria-label="Transaction history"
      className="bg-[#111827] border border-slate-800/90 rounded-2xl overflow-hidden"
    >
      {/* Header & primary export action */}
      <div className="p-6 border-b border-slate-800/80 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-50">
              Transactions
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {filters.startDate || filters.endDate
                ? `Custom range${filters.startDate ? ` from ${formatDisplayDate(filters.startDate)}` : ''}${filters.endDate ? ` to ${formatDisplayDate(filters.endDate)}` : ''}`
                : scopeAllDates
                ? 'All recorded dates'
                : formatMonthLabel(selectedMonth)}
              {' · '}
              {transactions.length} {transactions.length === 1 ? 'entry' : 'entries'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              role="group"
              aria-label="Date scope"
              className="inline-flex items-center gap-1 p-1 bg-[#0b101b] border border-slate-800 rounded-lg"
            >
              <button
                type="button"
                onClick={() => onChangeScopeAllDates(false)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !scopeAllDates && !filters.startDate && !filters.endDate
                    ? 'bg-slate-800 text-slate-50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Selected Month
              </button>
              <button
                type="button"
                onClick={() => onChangeScopeAllDates(true)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  scopeAllDates || Boolean(filters.startDate || filters.endDate)
                    ? 'bg-slate-800 text-slate-50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                All Dates
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileSelect}
              className="hidden"
              aria-label="Upload CSV file"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-medium rounded-lg border border-slate-700 text-slate-200 bg-[#0b101b] hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{importing ? 'Importing…' : 'Import CSV'}</span>
            </button>

            <a
              href={exportUrl}
              download
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                transactions.length === 0
                  ? 'border-slate-800 text-slate-600 pointer-events-none bg-[#0b101b]'
                  : 'border-slate-700 text-slate-200 bg-[#0b101b] hover:bg-slate-800'
              }`}
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Export CSV</span>
            </a>
          </div>
        </div>

        {/* Streamlined filter toolbar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <div className="relative lg:col-span-4">
            <Search
              className="pointer-events-none w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filters.search ?? ''}
              onChange={(e) => onUpdateFilters({ search: e.target.value })}
              placeholder="Search notes or category…"
              aria-label="Search transactions"
              className="w-full h-10 pl-9 pr-3 text-sm bg-[#0b101b] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:border-slate-600"
            />
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter by type"
              value={filters.type ?? 'all'}
              onChange={(e) =>
                onUpdateFilters({ type: e.target.value as 'all' | TransactionType })
              }
              className="w-full h-10 px-3 text-sm bg-[#0b101b] border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:border-slate-600"
            >
              <option value="all">All Types</option>
              <option value="expense">Expenses</option>
              <option value="income">Income</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter by category"
              value={filters.category ?? 'all'}
              onChange={(e) => onUpdateFilters({ category: e.target.value })}
              className="w-full h-10 px-3 text-sm bg-[#0b101b] border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:border-slate-600"
            >
              <option value="all">All Categories</option>
              <optgroup label="Expenses">
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Income">
                {INCOME_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="lg:col-span-2">
            <input
              type="date"
              aria-label="Start date"
              title="From date"
              value={filters.startDate ?? ''}
              onChange={(e) => {
                onUpdateFilters({ startDate: e.target.value || undefined });
              }}
              className="w-full h-10 px-2.5 text-xs font-mono tabular-nums bg-[#0b101b] border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:border-slate-600"
            />
          </div>

          <div className="lg:col-span-2 flex items-center gap-2">
            <input
              type="date"
              aria-label="End date"
              title="To date"
              value={filters.endDate ?? ''}
              min={filters.startDate || undefined}
              onChange={(e) => {
                onUpdateFilters({ endDate: e.target.value || undefined });
              }}
              className="w-full h-10 px-2.5 text-xs font-mono tabular-nums bg-[#0b101b] border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:border-slate-600"
            />
            {hasCustomFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                title="Reset filters"
                aria-label="Reset filters"
                className="h-10 px-2.5 shrink-0 inline-flex items-center justify-center text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table / List body */}
      {loading && transactions.length === 0 ? (
        <div className="p-6 space-y-3 animate-pulse">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div key={idx} className="h-11 bg-slate-800/60 rounded-lg w-full" />
          ))}
        </div>
      ) : transactions.length === 0 ? (
        <div className="py-16 px-6 text-center">
          <p className="text-sm font-medium text-slate-100">
            {hasCustomFilters
              ? 'No transactions match these filters'
              : `No transactions recorded in ${formatMonthLabel(selectedMonth)}`}
          </p>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            {hasCustomFilters
              ? 'Try clearing your search, choosing another category, or expanding the date range.'
              : 'Record an income or expense entry to start building your monthly ledger.'}
          </p>
          <div className="mt-4 flex items-center justify-center gap-2.5">
            {hasCustomFilters ? (
              <button
                type="button"
                onClick={onResetFilters}
                className="px-4 py-2 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onAddTransaction}
                  className="px-4 py-2 text-xs font-semibold text-slate-950 bg-slate-100 hover:bg-white rounded-lg transition-colors cursor-pointer"
                >
                  Add First Transaction
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={importing}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{importing ? 'Importing…' : 'Import CSV'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-800/80 bg-[#0d1320] text-xs font-medium text-slate-400">
                  <th className="py-3.5 pl-6 pr-3 w-32">Date</th>
                  <th className="py-3.5 px-3 w-36">Category</th>
                  <th className="py-3.5 px-3">Notes</th>
                  <th className="py-3.5 px-3 w-28">Type</th>
                  <th className="py-3.5 px-3 w-40 text-right">Amount</th>
                  <th className="py-3.5 pl-3 pr-6 w-32 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {transactions.map((tx) => {
                  const style = CATEGORY_STYLES[tx.category];
                  const isIncome = tx.type === 'income';
                  const isConfirming = confirmDeleteId === tx.id;

                  return (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="py-3.5 pl-6 pr-3 font-mono tabular-nums text-xs text-slate-400 whitespace-nowrap">
                        {formatDisplayDate(tx.date)}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md border ${style.bgClass} ${style.textClass} ${style.borderClass}`}
                        >
                          {tx.category}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-slate-200 max-w-md truncate">
                        {tx.notes || (
                          <span className="text-slate-600">No memo</span>
                        )}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium ${
                            isIncome ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {isIncome ? (
                            <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{isIncome ? 'Income' : 'Expense'}</span>
                        </span>
                      </td>

                      <td
                        className={`py-3.5 px-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                          isIncome ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatCurrency(tx.amount)}
                      </td>

                      <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                        {isConfirming ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(tx.id)}
                              disabled={deletingId === tx.id}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-rose-600 hover:bg-rose-500 rounded cursor-pointer"
                            >
                              {deletingId === tx.id ? '…' : 'Delete'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs font-medium text-slate-400 hover:text-slate-100 rounded cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEdit(tx)}
                              aria-label={`Edit ${tx.category} transaction`}
                              className="p-2 text-slate-500 hover:text-slate-100 hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(tx.id)}
                              aria-label={`Delete ${tx.category} transaction`}
                              className="p-2 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile responsive list */}
          <ul className="md:hidden divide-y divide-slate-800/70">
            {transactions.map((tx) => {
              const style = CATEGORY_STYLES[tx.category];
              const isIncome = tx.type === 'income';
              const isConfirming = confirmDeleteId === tx.id;

              return (
                <li key={tx.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md border ${style.bgClass} ${style.textClass} ${style.borderClass}`}
                        >
                          {tx.category}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          {formatDisplayDate(tx.date)}
                        </span>
                      </div>
                      <p className="text-sm text-slate-200 break-words">
                        {tx.notes || <span className="text-slate-600">No memo</span>}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-mono tabular-nums font-semibold ${
                          isIncome ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatCurrency(tx.amount)}
                      </p>
                      <p
                        className={`text-[11px] font-medium ${
                          isIncome ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {isIncome ? 'Income' : 'Expense'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(tx.id)}
                          disabled={deletingId === tx.id}
                          className="px-3 py-2 min-h-[40px] text-xs font-medium text-white bg-rose-600 rounded-lg cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-2 min-h-[40px] text-xs font-medium text-slate-200 bg-slate-800 rounded-lg cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(tx.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-rose-300 bg-rose-500/12 hover:bg-rose-500/20 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Filtered Totals Footer */}
          <div className="px-6 py-4 bg-[#0d1320] border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-slate-400">
              Filtered summary ({transactions.length}{' '}
              {transactions.length === 1 ? 'transaction' : 'transactions'})
            </span>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono tabular-nums">
              <span className="text-emerald-400 font-medium">
                Income: +{formatCurrency(filteredTotals.income)}
              </span>
              <span className="text-rose-400 font-medium">
                Expenses: -{formatCurrency(filteredTotals.expenses)}
              </span>
              <span
                className={`font-semibold ${
                  filteredNet >= 0 ? 'text-slate-100' : 'text-rose-400'
                }`}
              >
                Net: {filteredNet >= 0 ? '+' : ''}
                {formatCurrency(filteredNet)}
              </span>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
