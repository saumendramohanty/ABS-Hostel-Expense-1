import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
  type ExpenseRecord,
} from '../types/expense';
import { formatDateHeader, formatMonthLabel, formatRupees } from '../lib/format';

interface ExpenseListProps {
  expenses: ExpenseRecord[];
  selectedMonth: string;
  activeFilter: ExpenseCategory | 'All';
  onChangeFilter: (category: ExpenseCategory | 'All') => void;
  onDeleteExpense: (id: string) => Promise<void>;
  onFocusAddForm: () => void;
  loading: boolean;
}

interface GroupedDateSection {
  date: string;
  subtotal: number;
  items: ExpenseRecord[];
}

export function ExpenseList({
  expenses,
  selectedMonth,
  activeFilter,
  onChangeFilter,
  onDeleteExpense,
  onFocusAddForm,
  loading,
}: ExpenseListProps) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredExpenses =
    activeFilter === 'All'
      ? expenses
      : expenses.filter((item) => item.category === activeFilter);

  // Group expenses by date descending, preserving newest entry first within each date
  const dateMap = new Map<string, ExpenseRecord[]>();
  for (const item of filteredExpenses) {
    const existing = dateMap.get(item.date);
    if (existing) {
      existing.push(item);
    } else {
      dateMap.set(item.date, [item]);
    }
  }

  const groups: GroupedDateSection[] = Array.from(dateMap.entries())
    .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
    .map(([date, items]) => ({
      date,
      subtotal: items.reduce((sum, item) => sum + item.amount, 0),
      items: [...items].sort((a, b) => b.createdAtMs - a.createdAtMs),
    }));

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteExpense(id);
      setConfirmingId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      id="transactions"
      aria-labelledby="expense-list-heading"
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <h2
            id="expense-list-heading"
            className="text-lg font-semibold text-slate-900 tracking-tight"
          >
            Expenses by Date
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {formatMonthLabel(selectedMonth)}
            <span aria-hidden="true"> · </span>
            <span className="font-mono tabular-nums">
              {filteredExpenses.length}{' '}
              {filteredExpenses.length === 1 ? 'entry' : 'entries'}
            </span>
          </p>
        </div>

        {/* Interactive Category Filter Tabs */}
        <div
          role="group"
          aria-label="Filter expenses by category"
          className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto"
        >
          {(['All', ...EXPENSE_CATEGORIES] as const).map((option) => {
            const active = activeFilter === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => onChangeFilter(option)}
                aria-pressed={active}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3].map((groupIdx) => (
            <div key={groupIdx} className="border-t border-slate-100 pt-4">
              <div className="flex justify-between mb-3">
                <div className="h-4 w-36 bg-slate-100 rounded" />
                <div className="h-4 w-20 bg-slate-100 rounded" />
              </div>
              <div className="space-y-2">
                <div className="h-11 bg-slate-50 rounded-lg" />
                <div className="h-11 bg-slate-50 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      ) : groups.length === 0 ? (
        <div className="py-12 px-4 text-center border-t border-slate-100">
          <h3 className="text-base font-medium text-slate-900">
            {activeFilter === 'All'
              ? `No expenses logged for ${formatMonthLabel(selectedMonth)}`
              : `No ${activeFilter} expenses in ${formatMonthLabel(selectedMonth)}`}
          </h3>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            {activeFilter === 'All'
              ? 'Use the form above to record your daily mess, canteen, hostel, books, or personal expenses in ₹.'
              : 'Switch back to All categories or log a new expense in this category.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {activeFilter !== 'All' ? (
              <button
                type="button"
                onClick={() => onChangeFilter('All')}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
              >
                Show all categories
              </button>
            ) : (
              <button
                type="button"
                onClick={onFocusAddForm}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
              >
                Log First Expense
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {groups.map((group) => (
            <div key={group.date} className="py-5 first:pt-2 last:pb-0">
              {/* Date Group Header */}
              <div className="flex items-baseline justify-between gap-4 mb-2.5">
                <h3 className="text-sm font-semibold text-slate-800">
                  {formatDateHeader(group.date)}
                </h3>
                <span className="text-sm font-mono tabular-nums font-medium text-slate-500 whitespace-nowrap">
                  Day total {formatRupees(group.subtotal)}
                </span>
              </div>

              {/* Simple Expense Rows */}
              <ul className="divide-y divide-slate-100 border border-slate-100 rounded-lg bg-slate-50/40">
                {group.items.map((item) => {
                  const isConfirming = confirmingId === item.id;
                  const isDeleting = deletingId === item.id;

                  return (
                    <li
                      key={item.id}
                      className="min-h-[46px] px-4 py-2.5 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0 flex items-center gap-3">
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {item.category}
                        </span>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <span className="text-sm font-mono tabular-nums font-semibold text-slate-900">
                          {formatRupees(item.amount)}
                        </span>

                        {isConfirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => void handleConfirmDelete(item.id)}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-red-700 rounded hover:bg-red-800 disabled:opacity-60 transition-colors whitespace-nowrap"
                            >
                              {isDeleting ? 'Removing...' : 'Remove'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmingId(null)}
                              className="px-2.5 py-1 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded hover:text-slate-900 transition-colors whitespace-nowrap"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmingId(item.id)}
                            aria-label={`Delete ${formatRupees(item.amount)} ${item.category} expense on ${item.date}`}
                            className="p-2 -mr-1.5 rounded-md text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-red-700"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
