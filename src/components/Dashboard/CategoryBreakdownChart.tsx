import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CATEGORY_STYLES,
  formatCompactCurrency,
  formatCurrency,
  formatMonthLabel,
  type CategoryBreakdownItem,
  type ExpenseCategory,
} from '../../types/finance';

interface CategoryBreakdownChartProps {
  items: CategoryBreakdownItem[];
  monthlyExpenses: number;
  month: string;
  loading: boolean;
  activeCategoryFilter: string;
  onSelectCategory: (category: ExpenseCategory) => void;
  onAddExpense: () => void;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: CategoryBreakdownItem;
  }>;
}

function BreakdownTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  const style = CATEGORY_STYLES[item.category];

  return (
    <div className="bg-[#0b101b] border border-slate-700/90 rounded-lg shadow-xl px-3.5 py-2.5 text-xs">
      <div className="flex items-center gap-2 font-medium text-slate-100 mb-1">
        <span
          className="w-2.5 h-2.5 rounded-xs shrink-0"
          style={{ backgroundColor: style.hex }}
          aria-hidden="true"
        />
        <span>{item.category}</span>
      </div>
      <div className="font-mono tabular-nums text-slate-50 font-semibold text-sm">
        {formatCurrency(item.amount)}
      </div>
      <div className="text-slate-400 mt-0.5">
        {item.percentage.toFixed(1)}% of expenses · {item.count}{' '}
        {item.count === 1 ? 'entry' : 'entries'}
      </div>
    </div>
  );
}

export function CategoryBreakdownChart({
  items,
  monthlyExpenses,
  month,
  loading,
  activeCategoryFilter,
  onSelectCategory,
  onAddExpense,
}: CategoryBreakdownChartProps) {
  const monthLabel = formatMonthLabel(month);
  const chartHeight = Math.max(220, items.length * 42);

  return (
    <section
      id="spending"
      aria-label="Spending breakdown by category"
      className="bg-[#111827] border border-slate-800/90 rounded-2xl p-6 flex flex-col h-full"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
        <div>
          <h2 className="text-base font-semibold text-slate-50">
            Spending by Category
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {monthLabel} · Select any bar to filter transactions
          </p>
        </div>

        {monthlyExpenses > 0 && (
          <div className="text-right shrink-0">
            <span className="text-xs text-slate-500 block">Total spent</span>
            <span className="text-sm font-semibold font-mono tabular-nums text-slate-100">
              {formatCurrency(monthlyExpenses)}
            </span>
          </div>
        )}
      </div>

      {loading && items.length === 0 ? (
        <div className="flex-1 flex flex-col justify-center gap-4 min-h-[280px] animate-pulse">
          {[85, 65, 50, 38, 26, 18].map((w, idx) => (
            <div key={idx} className="flex items-center gap-3">
              <div className="h-3.5 w-20 bg-slate-800 rounded" />
              <div
                className="h-5 bg-slate-800/80 rounded"
                style={{ width: `${w}%` }}
              />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4 min-h-[280px]">
          <p className="text-sm font-medium text-slate-100">
            No expenses recorded for {monthLabel}
          </p>
          <p className="text-xs text-slate-400 mt-1 max-w-xs">
            Add an expense to see how your spending is distributed across categories.
          </p>
          <button
            type="button"
            onClick={onAddExpense}
            className="mt-4 px-4 py-2 text-xs font-semibold text-slate-950 bg-slate-100 hover:bg-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Log First Expense
          </button>
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-between gap-6">
          {/* Clean Horizontal Bar Chart (no pie chart) */}
          <div style={{ height: `${Math.min(chartHeight, 320)}px` }} className="w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={items}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                barCategoryGap="24%"
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                  stroke="#1e293b"
                />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val: number) => formatCompactCurrency(val)}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  width={96}
                  tick={{ fontSize: 12, fill: '#cbd5e1' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={<BreakdownTooltip />}
                  cursor={{ fill: 'rgba(148, 163, 184, 0.06)' }}
                />
                <Bar
                  dataKey="amount"
                  radius={[0, 6, 6, 0]}
                  maxBarSize={22}
                  onClick={(_entry, index) => {
                    const target = items[index];
                    if (target) onSelectCategory(target.category);
                  }}
                  className="cursor-pointer"
                >
                  {items.map((item) => {
                    const style = CATEGORY_STYLES[item.category];
                    const isDimmed =
                      activeCategoryFilter !== 'all' &&
                      activeCategoryFilter !== item.category;
                    return (
                      <Cell
                        key={item.category}
                        fill={style.hex}
                        fillOpacity={isDimmed ? 0.25 : 0.92}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Clean scannable breakdown list */}
          <div className="border-t border-slate-800/80 pt-4">
            <ul className="divide-y divide-slate-800/60 max-h-[190px] overflow-y-auto pr-1">
              {items.map((item) => {
                const style = CATEGORY_STYLES[item.category];
                const isSelected = activeCategoryFilter === item.category;
                return (
                  <li key={item.category}>
                    <button
                      type="button"
                      onClick={() => onSelectCategory(item.category)}
                      className={`w-full py-2.5 px-2.5 -mx-2.5 rounded-lg flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-slate-800/80'
                          : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: style.hex }}
                          aria-hidden="true"
                        />
                        <span className="text-sm font-medium text-slate-200 truncate">
                          {item.category}
                        </span>
                        <span className="text-xs text-slate-500 shrink-0">
                          {item.count}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums text-xs">
                        <span className="text-slate-400 w-11 text-right">
                          {item.percentage.toFixed(1)}%
                        </span>
                        <span className="font-medium text-slate-100 w-28 text-right text-sm">
                          {formatCurrency(item.amount)}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
