import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { BudgetProgressPanel } from './components/Budgets/BudgetProgressPanel';
import { CategoryBreakdownChart } from './components/Dashboard/CategoryBreakdownChart';
import { SummaryCards } from './components/Dashboard/SummaryCards';
import { Header } from './components/Layout/Header';
import { TransactionModal } from './components/Transactions/TransactionModal';
import { TransactionTable } from './components/Transactions/TransactionTable';
import { budgetsApi, summaryApi, transactionsApi } from './services/api';
import {
  formatMonthLabel,
  getCurrentMonthKey,
  shiftMonthKey,
  type DashboardSummary,
  type ExpenseCategory,
  type Transaction,
  type TransactionFilters,
  type TransactionInput,
  type TransactionType,
} from './types/finance';

export default function App() {
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthKey());
  const [scopeAllDates, setScopeAllDates] = useState(false);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [loadingTransactions, setLoadingTransactions] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [filters, setFilters] = useState<TransactionFilters>({
    category: 'all',
    type: 'all',
    search: '',
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [modalDefaultType, setModalDefaultType] = useState<TransactionType>('expense');
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const effectiveQueryFilters = useMemo<TransactionFilters>(() => {
    const hasExplicitRange = Boolean(filters.startDate || filters.endDate);
    return {
      ...filters,
      month: !scopeAllDates && !hasExplicitRange ? selectedMonth : undefined,
    };
  }, [filters, scopeAllDates, selectedMonth]);

  const fetchSummary = useCallback(async (month: string) => {
    setLoadingSummary(true);
    try {
      const data = await summaryApi.get(month);
      setSummary(data);
      setErrorMessage(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to load dashboard summary.');
    } finally {
      setLoadingSummary(false);
    }
  }, []);

  const fetchTransactions = useCallback(async (query: TransactionFilters) => {
    setLoadingTransactions(true);
    try {
      const list = await transactionsApi.list(query);
      setTransactions(list);
      setErrorMessage(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to load transactions.');
    } finally {
      setLoadingTransactions(false);
    }
  }, []);

  useEffect(() => {
    void fetchSummary(selectedMonth);
  }, [selectedMonth, fetchSummary]);

  useEffect(() => {
    const debounceMs = filters.search ? 180 : 0;
    const timer = window.setTimeout(() => {
      void fetchTransactions(effectiveQueryFilters);
    }, debounceMs);
    return () => window.clearTimeout(timer);
  }, [effectiveQueryFilters, filters.search, fetchTransactions]);

  const refreshAll = useCallback(async () => {
    await Promise.all([
      fetchSummary(selectedMonth),
      fetchTransactions(effectiveQueryFilters),
    ]);
  }, [fetchSummary, fetchTransactions, selectedMonth, effectiveQueryFilters]);

  function openNewTransaction(type: TransactionType = 'expense') {
    setEditingTransaction(null);
    setModalDefaultType(type);
    setModalOpen(true);
  }

  function openEditTransaction(tx: Transaction) {
    setEditingTransaction(tx);
    setModalDefaultType(tx.type);
    setModalOpen(true);
  }

  async function handleSaveTransaction(input: TransactionInput, editId?: string) {
    if (editId) {
      await transactionsApi.update(editId, input);
      showToast('Transaction updated.');
    } else {
      await transactionsApi.create(input);
      showToast('Transaction recorded.');
    }
    await refreshAll();
  }

  async function handleDeleteTransaction(id: string) {
    await transactionsApi.remove(id);
    showToast('Transaction deleted.');
    await refreshAll();
  }

  async function handleImportCsv(csvText: string) {
    try {
      const result = await transactionsApi.importCsv(csvText);
      const skippedNote =
        result.skippedCount > 0 ? ` (${result.skippedCount} skipped)` : '';
      showToast(`Imported ${result.importedCount} transactions${skippedNote}.`);
      setScopeAllDates(true);
      await refreshAll();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to import CSV file.');
    }
  }

  async function handleSaveBudget(category: ExpenseCategory, limit: number) {
    await budgetsApi.save(selectedMonth, category, limit);
    showToast(`${category} monthly budget updated.`);
    await fetchSummary(selectedMonth);
  }

  async function handleDeleteBudget(category: ExpenseCategory) {
    await budgetsApi.remove(selectedMonth, category);
    showToast(`${category} budget removed.`);
    await fetchSummary(selectedMonth);
  }

  function handleSelectCategoryFromChart(category: ExpenseCategory) {
    setFilters((prev) => ({
      ...prev,
      category: prev.category === category ? 'all' : category,
      type: prev.category === category ? 'all' : 'expense',
    }));
  }

  function handleUpdateFilters(patch: Partial<TransactionFilters>) {
    setFilters((prev) => ({ ...prev, ...patch }));
  }

  function handleResetFilters() {
    setScopeAllDates(false);
    setFilters({ category: 'all', type: 'all', search: '', startDate: undefined, endDate: undefined });
  }

  const currentMonthKey = getCurrentMonthKey();
  const isCurrentMonth = selectedMonth === currentMonthKey;
  const exportUrl = transactionsApi.getExportUrl(effectiveQueryFilters);

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col">
      <Header onAddTransaction={() => openNewTransaction('expense')} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Workspace heading & month switcher */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-50 [text-wrap:balance]">
              Overview
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Daily income, expenses, and monthly category budgets in Indian Rupees.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <div className="inline-flex items-center bg-[#111827] border border-slate-800 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
                aria-label="Previous month"
                className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="px-3 flex items-center gap-2 text-sm font-medium text-slate-100 whitespace-nowrap min-w-[156px] justify-center">
                <Calendar className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                <span>{formatMonthLabel(selectedMonth)}</span>
              </div>

              <button
                type="button"
                onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
                aria-label="Next month"
                className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {!isCurrentMonth && (
              <button
                type="button"
                onClick={() => setSelectedMonth(currentMonthKey)}
                className="px-3.5 py-2 min-h-[42px] text-xs font-medium text-slate-200 bg-[#111827] border border-slate-800 hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Current Month
              </button>
            )}
          </div>
        </div>

        {/* Error notice */}
        {errorMessage && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-sm text-rose-300"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-200 bg-rose-500/15 border border-rose-500/30 hover:bg-rose-500/25 rounded-lg cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Top Summary Row */}
        <SummaryCards
          summary={summary}
          month={selectedMonth}
          loading={loadingSummary}
        />

        {/* Middle 2-Column Section: Spending Bar Chart + Monthly Budgets */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6">
            <CategoryBreakdownChart
              items={summary?.categoryBreakdown ?? []}
              monthlyExpenses={summary?.monthlyExpenses ?? 0}
              month={selectedMonth}
              loading={loadingSummary}
              activeCategoryFilter={filters.category ?? 'all'}
              onSelectCategory={handleSelectCategoryFromChart}
              onAddExpense={() => openNewTransaction('expense')}
            />
          </div>

          <div className="lg:col-span-6">
            <BudgetProgressPanel
              items={summary?.budgetProgress ?? []}
              totalLimit={summary?.totalBudgetLimit ?? 0}
              totalSpent={summary?.totalBudgetSpent ?? 0}
              month={selectedMonth}
              loading={loadingSummary}
              onSaveBudget={handleSaveBudget}
              onDeleteBudget={handleDeleteBudget}
            />
          </div>
        </div>

        {/* Bottom Section: Searchable & Filterable Transaction Ledger */}
        <TransactionTable
          transactions={transactions}
          loading={loadingTransactions}
          selectedMonth={selectedMonth}
          scopeAllDates={scopeAllDates}
          filters={filters}
          exportUrl={exportUrl}
          onChangeScopeAllDates={(allDates) => {
            setScopeAllDates(allDates);
            if (!allDates) {
              setFilters((prev) => ({ ...prev, startDate: undefined, endDate: undefined }));
            }
          }}
          onUpdateFilters={handleUpdateFilters}
          onResetFilters={handleResetFilters}
          onEdit={openEditTransaction}
          onDelete={handleDeleteTransaction}
          onAddTransaction={() => openNewTransaction('expense')}
          onImportCsv={handleImportCsv}
        />
      </main>

      <footer className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 border-t border-slate-800/70 mt-8 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>Ledgerline</span>
        <span>Formatted in Indian Rupees (₹ INR)</span>
      </footer>

      <TransactionModal
        open={modalOpen}
        editingTransaction={editingTransaction}
        defaultType={modalDefaultType}
        defaultMonth={selectedMonth}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveTransaction}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 px-4 py-2.5 text-sm font-medium text-slate-950 bg-slate-100 rounded-lg shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
