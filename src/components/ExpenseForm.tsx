import { useEffect, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import {
  BLUEPRINT_CONSTRAINTS,
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
} from '../types/expense';
import { getDefaultDateForMonth } from '../lib/format';

interface ExpenseFormProps {
  selectedMonth: string;
  onAddExpense: (input: {
    date: string;
    category: ExpenseCategory;
    amount: number;
  }) => Promise<void>;
  amountInputRef?: React.RefObject<HTMLInputElement | null>;
}

export function ExpenseForm({
  selectedMonth,
  onAddExpense,
  amountInputRef,
}: ExpenseFormProps) {
  const [date, setDate] = useState<string>(() => getDefaultDateForMonth(selectedMonth));
  const [category, setCategory] = useState<ExpenseCategory>('Food');
  const [amountInput, setAmountInput] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Sync default date when the user navigates to a different month
  useEffect(() => {
    if (!date.startsWith(selectedMonth)) {
      setDate(getDefaultDateForMonth(selectedMonth));
    }
  }, [selectedMonth, date]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSavedNotice(null);

    if (!BLUEPRINT_CONSTRAINTS.DATE_PATTERN.test(date)) {
      setErrorMessage('Please choose a valid date between 2000 and 2099.');
      return;
    }

    if (!EXPENSE_CATEGORIES.includes(category)) {
      setErrorMessage('Please select one of the four valid categories.');
      return;
    }

    const parsedAmount = Number(amountInput);
    if (
      !amountInput.trim() ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount < BLUEPRINT_CONSTRAINTS.MIN_AMOUNT ||
      parsedAmount > BLUEPRINT_CONSTRAINTS.MAX_AMOUNT
    ) {
      setErrorMessage('Enter an amount between ₹0.01 and ₹10,00,000.');
      return;
    }

    const roundedAmount = Math.round(parsedAmount * 100) / 100;

    setSubmitting(true);
    try {
      await onAddExpense({
        date,
        category,
        amount: roundedAmount,
      });
      setAmountInput('');
      setSavedNotice(`Added ₹${roundedAmount.toLocaleString('en-IN')} under ${category}.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not save expense. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="log-expense"
      aria-labelledby="add-expense-heading"
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7"
    >
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 mb-5">
        <div>
          <h2
            id="add-expense-heading"
            className="text-lg font-semibold text-slate-900 tracking-tight"
          >
            Add Expense
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Record a hostel expense with date, category, and amount in ₹.
          </p>
        </div>
        {savedNotice && (
          <p
            role="status"
            aria-live="polite"
            className="text-sm font-medium text-teal-800 whitespace-nowrap"
          >
            {savedNotice}
          </p>
        )}
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
          {/* Input 1: Date */}
          <div className="sm:col-span-3">
            <label
              htmlFor="expense-date"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Date
            </label>
            <input
              id="expense-date"
              type="date"
              required
              min="2000-01-01"
              max="2099-12-31"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setErrorMessage(null);
              }}
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-slate-900 text-sm font-mono tabular-nums focus:outline-none focus:border-teal-700 focus-visible:ring-2 focus-visible:ring-teal-700/20 transition-colors"
            />
          </div>

          {/* Input 2: Category */}
          <div className="sm:col-span-4">
            <label
              htmlFor="expense-category"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Category
            </label>
            <select
              id="expense-category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as ExpenseCategory);
                setErrorMessage(null);
              }}
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-teal-700 focus-visible:ring-2 focus-visible:ring-teal-700/20 transition-colors"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Input 3: Amount in ₹ */}
          <div className="sm:col-span-3">
            <label
              htmlFor="expense-amount"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Amount (₹)
            </label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500 text-sm font-mono"
              >
                ₹
              </span>
              <input
                ref={amountInputRef}
                id="expense-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min={BLUEPRINT_CONSTRAINTS.MIN_AMOUNT}
                max={BLUEPRINT_CONSTRAINTS.MAX_AMOUNT}
                placeholder="0"
                required
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setErrorMessage(null);
                }}
                className="w-full h-11 pl-8 pr-3.5 rounded-lg border border-slate-300 bg-white text-slate-900 text-sm font-mono tabular-nums placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus-visible:ring-2 focus-visible:ring-teal-700/20 transition-colors"
              />
            </div>
          </div>

          {/* Primary Action */}
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 px-4 inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{submitting ? 'Saving...' : 'Add Expense'}</span>
            </button>
          </div>
        </div>

        {errorMessage && (
          <p role="alert" className="mt-3 text-sm font-medium text-red-700">
            {errorMessage}
          </p>
        )}
      </form>
    </section>
  );
}
