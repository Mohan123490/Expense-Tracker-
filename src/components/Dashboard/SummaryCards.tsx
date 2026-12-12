import {
  formatCurrency,
  formatMonthLabel,
  type DashboardSummary,
} from '../../types/finance';

interface SummaryCardsProps {
  summary: DashboardSummary | null;
  month: string;
  loading: boolean;
}

export function SummaryCards({ summary, month, loading }: SummaryCardsProps) {
  const monthLabel = formatMonthLabel(month);

  if (loading && !summary) {
    return (
      <section
        id="overview"
        aria-label="Financial summary loading"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="bg-[#111827] border border-slate-800/90 rounded-2xl p-6 h-[132px] animate-pulse"
          >
            <div className="h-3.5 w-24 bg-slate-800 rounded mb-4" />
            <div className="h-8 w-36 bg-slate-800 rounded mb-3" />
            <div className="h-3 w-32 bg-slate-800/70 rounded" />
          </div>
        ))}
      </section>
    );
  }

  const totalBalance = summary?.totalBalance ?? 0;
  const monthlyIncome = summary?.monthlyIncome ?? 0;
  const monthlyExpenses = summary?.monthlyExpenses ?? 0;
  const monthlyNet = summary?.monthlyNet ?? 0;
  const savingsRate =
    monthlyIncome > 0
      ? Math.round(((monthlyIncome - monthlyExpenses) / monthlyIncome) * 100)
      : null;

  const budgetPercent =
    summary && summary.totalBudgetLimit > 0
      ? Math.round((summary.totalBudgetSpent / summary.totalBudgetLimit) * 100)
      : null;

  return (
    <section
      id="overview"
      aria-label="Financial summary"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
    >
      {/* Total Balance */}
      <article className="bg-[#111827] border border-slate-800/90 rounded-2xl p-6 flex flex-col justify-between min-h-[132px]">
        <h2 className="text-xs font-medium text-slate-400">Total Balance</h2>
        <p
          className={`mt-2.5 text-2xl font-semibold tracking-tight font-mono tabular-nums ${
            totalBalance < 0 ? 'text-rose-400' : 'text-slate-50'
          }`}
        >
          {formatCurrency(totalBalance)}
        </p>
        <p className="mt-2.5 text-xs text-slate-500">All-time net position</p>
      </article>

      {/* Monthly Income */}
      <article className="bg-[#111827] border border-slate-800/90 rounded-2xl p-6 flex flex-col justify-between min-h-[132px]">
        <h2 className="text-xs font-medium text-slate-400">Monthly Income</h2>
        <p className="mt-2.5 text-2xl font-semibold tracking-tight font-mono tabular-nums text-emerald-400">
          +{formatCurrency(monthlyIncome)}
        </p>
        <p className="mt-2.5 text-xs text-slate-500">{monthLabel} inflows</p>
      </article>

      {/* Monthly Expenses */}
      <article className="bg-[#111827] border border-slate-800/90 rounded-2xl p-6 flex flex-col justify-between min-h-[132px]">
        <h2 className="text-xs font-medium text-slate-400">Monthly Expenses</h2>
        <p className="mt-2.5 text-2xl font-semibold tracking-tight font-mono tabular-nums text-rose-400">
          -{formatCurrency(monthlyExpenses)}
        </p>
        <p className="mt-2.5 text-xs text-slate-500">
          {budgetPercent !== null
            ? `${budgetPercent}% of ${formatCurrency(summary?.totalBudgetLimit ?? 0)} budgeted`
            : `${monthLabel} outflows`}
        </p>
      </article>

      {/* Net Savings */}
      <article className="bg-[#111827] border border-slate-800/90 rounded-2xl p-6 flex flex-col justify-between min-h-[132px]">
        <h2 className="text-xs font-medium text-slate-400">Monthly Net</h2>
        <p
          className={`mt-2.5 text-2xl font-semibold tracking-tight font-mono tabular-nums ${
            monthlyNet >= 0 ? 'text-emerald-400' : 'text-rose-400'
          }`}
        >
          {monthlyNet >= 0 ? '+' : ''}
          {formatCurrency(monthlyNet)}
        </p>
        <p className="mt-2.5 text-xs text-slate-500">
          {savingsRate !== null
            ? savingsRate >= 0
              ? `${savingsRate}% saved this month`
              : `Over income by ${Math.abs(savingsRate)}%`
            : `No income logged`}
        </p>
      </article>
    </section>
  );
}
