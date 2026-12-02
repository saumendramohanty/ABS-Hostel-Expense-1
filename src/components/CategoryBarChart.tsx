import { useState } from 'react';
import {
  CATEGORY_META,
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
} from '../types/expense';
import { formatRupees, formatRupeesCompact } from '../lib/format';

export interface CategoryTotalsMap {
  Food: number;
  Hostel: number;
  Books: number;
  'Entertainment & Others': number;
}

export interface CategoryCountsMap {
  Food: number;
  Hostel: number;
  Books: number;
  'Entertainment & Others': number;
}

interface CategoryBarChartProps {
  totals: CategoryTotalsMap;
  counts: CategoryCountsMap;
  grandTotal: number;
  activeFilter: ExpenseCategory | 'All';
  onSelectCategory: (category: ExpenseCategory | 'All') => void;
  loading: boolean;
}

function getNiceCeiling(maxValue: number): number {
  if (maxValue <= 0) return 1000;
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxValue)));
  const normalized = maxValue / magnitude;
  let niceNormalized: number;
  if (normalized <= 1.2) niceNormalized = 1.2;
  else if (normalized <= 1.5) niceNormalized = 1.5;
  else if (normalized <= 2) niceNormalized = 2;
  else if (normalized <= 2.5) niceNormalized = 2.5;
  else if (normalized <= 4) niceNormalized = 4;
  else if (normalized <= 5) niceNormalized = 5;
  else if (normalized <= 8) niceNormalized = 8;
  else niceNormalized = 10;
  return Math.ceil(niceNormalized * magnitude);
}

export function CategoryBarChart({
  totals,
  counts,
  grandTotal,
  activeFilter,
  onSelectCategory,
  loading,
}: CategoryBarChartProps) {
  const [hoveredCategory, setHoveredCategory] = useState<ExpenseCategory | null>(null);

  const values = EXPENSE_CATEGORIES.map((cat) => totals[cat]);
  const maxSpend = Math.max(...values, 0);
  const ceiling = getNiceCeiling(maxSpend);
  const ticks = [ceiling, ceiling * 0.75, ceiling * 0.5, ceiling * 0.25, 0];

  const focusedCategory =
    hoveredCategory ?? (activeFilter !== 'All' ? activeFilter : null);

  return (
    <section
      id="breakdown"
      aria-labelledby="category-chart-heading"
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7"
    >
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 mb-6">
        <div>
          <h2
            id="category-chart-heading"
            className="text-lg font-semibold text-slate-900 tracking-tight"
          >
            Spending by Category
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {focusedCategory
              ? `${focusedCategory} · ${formatRupees(totals[focusedCategory])} (${
                  grandTotal > 0
                    ? Math.round((totals[focusedCategory] / grandTotal) * 100)
                    : 0
                }% of monthly total) · ${counts[focusedCategory]} ${
                  counts[focusedCategory] === 1 ? 'entry' : 'entries'
                }`
              : 'Hover or click a bar to inspect and filter category expenses.'}
          </p>
        </div>
        {activeFilter !== 'All' && (
          <button
            type="button"
            onClick={() => onSelectCategory('All')}
            className="text-sm font-medium text-teal-700 hover:text-teal-900 underline underline-offset-4 whitespace-nowrap self-start sm:self-auto"
          >
            Show all categories
          </button>
        )}
      </div>

      {loading ? (
        <div className="h-64 flex items-end gap-6 pt-8 pb-6 px-4 animate-pulse">
          {[45, 75, 30, 55].map((pct, idx) => (
            <div key={idx} className="flex-1 flex flex-col items-center gap-3 h-full justify-end">
              <div
                className="w-full max-w-[76px] bg-slate-100 rounded-t-md"
                style={{ height: `${pct}%` }}
              />
              <div className="h-3 w-16 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : (
        <div className="relative">
          {/* Chart grid + bars */}
          <div className="flex gap-3 sm:gap-5">
            {/* Y-axis tick labels */}
            <div
              aria-hidden="true"
              className="flex flex-col justify-between h-60 py-0 text-right pr-2 shrink-0 select-none"
            >
              {ticks.map((tick, idx) => (
                <span
                  key={idx}
                  className="text-xs font-mono tabular-nums text-slate-400 leading-none -translate-y-1.5"
                >
                  {formatRupeesCompact(tick)}
                </span>
              ))}
            </div>

            {/* Plot area */}
            <div className="relative flex-1 h-60 border-b border-slate-200">
              {/* Horizontal hairline gridlines */}
              <div
                aria-hidden="true"
                className="absolute inset-0 flex flex-col justify-between pointer-events-none"
              >
                {ticks.map((_, idx) => (
                  <div
                    key={idx}
                    className={`w-full border-t ${
                      idx === ticks.length - 1
                        ? 'border-transparent'
                        : 'border-slate-100'
                    }`}
                  />
                ))}
              </div>

              {/* Bars */}
              <div className="relative z-10 h-full grid grid-cols-4 gap-3 sm:gap-6 px-1 sm:px-6 items-end">
                {EXPENSE_CATEGORIES.map((category) => {
                  const amount = totals[category];
                  const heightPct =
                    ceiling > 0 && amount > 0
                      ? Math.max((amount / ceiling) * 100, 2.5)
                      : 0;
                  const meta = CATEGORY_META[category];
                  const isFiltered =
                    activeFilter !== 'All' && activeFilter !== category;
                  const isActive = activeFilter === category;
                  const share =
                    grandTotal > 0 ? Math.round((amount / grandTotal) * 100) : 0;

                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() =>
                        onSelectCategory(isActive ? 'All' : category)
                      }
                      onMouseEnter={() => setHoveredCategory(category)}
                      onMouseLeave={() => setHoveredCategory(null)}
                      onFocus={() => setHoveredCategory(category)}
                      onBlur={() => setHoveredCategory(null)}
                      aria-label={`${category}: ${formatRupees(amount)} (${share}% of monthly spending)`}
                      aria-pressed={isActive}
                      className={`group relative h-full flex flex-col justify-end items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-md transition-opacity duration-150 ${
                        isFiltered ? 'opacity-40 hover:opacity-80' : 'opacity-100'
                      }`}
                    >
                      {/* Direct value label above bar */}
                      <span
                        className={`mb-2 text-xs sm:text-sm font-mono tabular-nums font-medium transition-colors whitespace-nowrap ${
                          amount > 0 ? 'text-slate-800' : 'text-slate-400'
                        }`}
                      >
                        {formatRupees(amount)}
                      </span>

                      {/* Bar column */}
                      <div className="w-full max-w-[76px] h-[calc(100%-26px)] flex items-end justify-center">
                        {amount > 0 ? (
                          <div
                            className="w-full rounded-t-md transition-transform duration-150 origin-bottom group-hover:scale-y-[1.02]"
                            style={{
                              height: `${heightPct}%`,
                              backgroundColor:
                                hoveredCategory === category || isActive
                                  ? meta.barHoverColor
                                  : meta.barColor,
                            }}
                          />
                        ) : (
                          <div className="w-full h-[3px] rounded-t bg-slate-200" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* X-axis category labels */}
          <div className="flex gap-3 sm:gap-5 mt-3">
            <div className="pr-2 shrink-0 w-[44px] sm:w-[48px]" aria-hidden="true" />
            <div className="flex-1 grid grid-cols-4 gap-3 sm:gap-6 px-1 sm:px-6 text-center">
              {EXPENSE_CATEGORIES.map((category) => {
                const isActive = activeFilter === category;
                const amount = totals[category];
                const share =
                  grandTotal > 0 ? Math.round((amount / grandTotal) * 100) : 0;

                return (
                  <div key={category} className="min-w-0">
                    <div
                      className={`text-xs sm:text-sm font-medium truncate ${
                        isActive ? 'text-teal-800 underline underline-offset-4' : 'text-slate-700'
                      }`}
                      title={category}
                    >
                      {category}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-400 mt-0.5">
                      {share}%
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
