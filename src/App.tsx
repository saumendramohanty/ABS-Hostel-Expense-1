import { useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { ChevronLeft, ChevronRight, LogOut } from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  formatMonthLabel,
  formatRupees,
  getCurrentMonthKey,
  shiftMonthKey,
} from './lib/format';
import {
  BLUEPRINT_CONSTRAINTS,
  CATEGORY_META,
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
  type ExpenseRecord,
} from './types/expense';
import { ExpenseForm } from './components/ExpenseForm';
import {
  CategoryBarChart,
  type CategoryCountsMap,
  type CategoryTotalsMap,
} from './components/CategoryBarChart';
import { ExpenseList } from './components/ExpenseList';

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [dataLoading, setDataLoading] = useState<boolean>(true);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    getCurrentMonthKey()
  );
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<
    ExpenseCategory | 'All'
  >('All');

  const amountInputRef = useRef<HTMLInputElement | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setExpenses([]);
        setDataLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      return;
    }

    setDataLoading(true);
    const expensesQuery = query(
      collection(db, 'expenses'),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(
      expensesQuery,
      (snapshot) => {
        const records: ExpenseRecord[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          const category = data.category as ExpenseCategory;
          if (!EXPENSE_CATEGORIES.includes(category)) {
            return;
          }
          const createdAt = data.createdAt as Timestamp | null | undefined;
          const createdAtMs =
            createdAt && typeof createdAt.toMillis === 'function'
              ? createdAt.toMillis()
              : 0;
          records.push({
            id: docSnap.id,
            userId: String(data.userId ?? ''),
            date: String(data.date ?? ''),
            month: String(data.month ?? ''),
            category,
            amount: Number(data.amount ?? 0),
            createdAtMs,
          });
        });
        setExpenses(records);
        setDataLoading(false);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'expenses');
        } catch (wrapped) {
          setFatalError(
            wrapped instanceof Error ? wrapped : new Error(String(wrapped))
          );
        }
      }
    );

    return () => unsubscribe();
  }, [authReady, user]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.'
        );
      } else {
        setAuthError(
          error instanceof Error
            ? error.message
            : 'Unable to sign in with Google right now.'
        );
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    try {
      await signOut(auth);
      setActiveCategoryFilter('All');
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : 'Could not sign out.'
      );
    }
  };

  const handleAddExpense = async (input: {
    date: string;
    category: ExpenseCategory;
    amount: number;
  }) => {
    if (!user) {
      throw new Error('Please sign in with Google to save expenses.');
    }

    const month = input.date.slice(0, 7);
    if (
      !BLUEPRINT_CONSTRAINTS.USER_ID_PATTERN.test(user.uid) ||
      user.uid.length > BLUEPRINT_CONSTRAINTS.USER_ID_MAX_LENGTH ||
      !BLUEPRINT_CONSTRAINTS.DATE_PATTERN.test(input.date) ||
      !BLUEPRINT_CONSTRAINTS.MONTH_PATTERN.test(month) ||
      !EXPENSE_CATEGORIES.includes(input.category) ||
      !Number.isFinite(input.amount) ||
      input.amount < BLUEPRINT_CONSTRAINTS.MIN_AMOUNT ||
      input.amount > BLUEPRINT_CONSTRAINTS.MAX_AMOUNT
    ) {
      throw new Error('Expense details do not satisfy validation constraints.');
    }

    try {
      await addDoc(collection(db, 'expenses'), {
        userId: user.uid,
        date: input.date,
        month,
        category: input.category,
        amount: input.amount,
        createdAt: serverTimestamp(),
      });
      if (month !== selectedMonth) {
        setSelectedMonth(month);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'expenses');
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'expenses', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `expenses/${id}`);
    }
  };

  const monthExpenses = useMemo(
    () => expenses.filter((item) => item.month === selectedMonth),
    [expenses, selectedMonth]
  );

  const { categoryTotals, categoryCounts, monthlyTotal } = useMemo(() => {
    const totals: CategoryTotalsMap = {
      Food: 0,
      Hostel: 0,
      Books: 0,
      'Entertainment & Others': 0,
    };
    const counts: CategoryCountsMap = {
      Food: 0,
      Hostel: 0,
      Books: 0,
      'Entertainment & Others': 0,
    };
    let grand = 0;

    for (const item of monthExpenses) {
      totals[item.category] += item.amount;
      counts[item.category] += 1;
      grand += item.amount;
    }

    return {
      categoryTotals: totals,
      categoryCounts: counts,
      monthlyTotal: Math.round(grand * 100) / 100,
    };
  }, [monthExpenses]);

  const currentMonthKey = getCurrentMonthKey();

  const focusAddForm = () => {
    amountInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    amountInputRef.current?.focus();
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
            <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display">
              ABS Hostel Ledger
            </span>
          </div>
        </header>
        <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6 animate-pulse">
          <div className="h-44 bg-white border border-slate-200 rounded-xl" />
          <div className="h-32 bg-white border border-slate-200 rounded-xl" />
          <div className="h-64 bg-white border border-slate-200 rounded-xl" />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display"
          >
            ABS Hostel Ledger
          </a>

          {user ? (
            <nav
              aria-label="Primary sections"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
            >
              <a
                href="#overview"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Overview
              </a>
              <a
                href="#log-expense"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Add Expense
              </a>
              <a
                href="#breakdown"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Category Chart
              </a>
              <a
                href="#transactions"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Daily Log
              </a>
            </nav>
          ) : (
            <nav
              aria-label="Overview links"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
            >
              <a
                href="#overview"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Overview
              </a>
              <a
                href="#categories"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Categories
              </a>
              <a
                href="#sync"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Google Sync
              </a>
            </nav>
          )}

          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleGoogleSignIn()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {!user ? (
          /* Signed-Out Entry View */
          <div id="overview" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 sm:p-10 flex flex-col justify-between">
              <div>
                <p className="text-sm font-medium text-teal-800">
                  ABS Business School Hostel
                </p>
                <h1 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance] font-display">
                  Monthly Expense Tracker for Hostel Life
                </h1>
                <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                  Keep every rupee accounted for on one clean page. Log daily expenses across
                  Food, Hostel, Books, and Entertainment &amp; Others, inspect your category bar
                  chart, and keep your ledger synced with your Google account.
                </p>

                <div id="sync" className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleGoogleSignIn()}
                    className="inline-flex items-center justify-center gap-3 px-5 py-3 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                  >
                    <GoogleMark />
                    <span>
                      {authBusy ? 'Connecting to Google...' : 'Continue with Google'}
                    </span>
                  </button>
                </div>

                {authError && (
                  <p role="alert" className="mt-4 text-sm font-medium text-red-700">
                    {authError}
                  </p>
                )}
              </div>

              <div className="mt-10 pt-6 border-t border-slate-100 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span>Private Google Sign-In</span>
                <span aria-hidden="true">·</span>
                <span>Indian Rupee (₹) Ledger</span>
                <span aria-hidden="true">·</span>
                <span>Date-Grouped Daily History</span>
              </div>
            </div>

            {/* Clean Structural Preview */}
            <aside
              id="categories"
              aria-label="Sample layout preview"
              className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Example Monthly Structure
                </p>
                <div className="mt-3 pb-6 border-b border-slate-100">
                  <div className="text-sm text-slate-500">Monthly Total</div>
                  <div className="mt-1 text-3xl font-mono tabular-nums font-semibold text-slate-900">
                    ₹14,650
                  </div>
                </div>

                <dl className="mt-6 space-y-4">
                  {[
                    { cat: 'Food' as const, amount: '₹5,400', width: '78%' },
                    { cat: 'Hostel' as const, amount: '₹6,500', width: '92%' },
                    { cat: 'Books' as const, amount: '₹1,450', width: '28%' },
                    {
                      cat: 'Entertainment & Others' as const,
                      amount: '₹1,300',
                      width: '24%',
                    },
                  ].map((row) => (
                    <div key={row.cat}>
                      <div className="flex items-baseline justify-between text-sm">
                        <dt className="font-medium text-slate-800">{row.cat}</dt>
                        <dd className="font-mono tabular-nums font-medium text-slate-900">
                          {row.amount}
                        </dd>
                      </div>
                      <div className="mt-1.5 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: row.width,
                            backgroundColor: CATEGORY_META[row.cat].barColor,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </dl>
              </div>

              <p className="mt-8 pt-5 border-t border-slate-100 text-xs text-slate-500">
                Sign in with your Google account to create and save your own hostel ledger.
              </p>
            </aside>
          </div>
        ) : (
          /* Signed-In One Clean Page Expense Tracker */
          <div className="space-y-6">
            {authError && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 text-red-800 text-sm font-medium rounded-lg px-4 py-3"
              >
                {authError}
              </div>
            )}

            {/* 1. Prominent Monthly Total + 4-Category Summary Strip */}
            <section
              id="overview"
              aria-labelledby="monthly-overview-heading"
              className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8"
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-100">
                <div>
                  {/* Quiet unboxed metadata line */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>ABS Business School Hostel</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[260px]">
                      {user.displayName || user.email}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {monthExpenses.length}{' '}
                      {monthExpenses.length === 1 ? 'entry' : 'entries'}
                    </span>
                  </div>

                  {/* Month Switcher */}
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50/70">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedMonth((prev) => shiftMonthKey(prev, -1))
                        }
                        aria-label="Previous month"
                        className="p-2.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-l-lg transition-colors focus-visible:outline-2 focus-visible:outline-teal-700"
                      >
                        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <h1
                        id="monthly-overview-heading"
                        className="px-4 text-base sm:text-lg font-semibold text-slate-900 whitespace-nowrap font-display"
                      >
                        {formatMonthLabel(selectedMonth)}
                      </h1>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedMonth((prev) => shiftMonthKey(prev, 1))
                        }
                        aria-label="Next month"
                        className="p-2.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-r-lg transition-colors focus-visible:outline-2 focus-visible:outline-teal-700"
                      >
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    {selectedMonth !== currentMonthKey && (
                      <button
                        type="button"
                        onClick={() => setSelectedMonth(currentMonthKey)}
                        className="text-xs font-medium text-teal-700 hover:text-teal-900 underline underline-offset-4 whitespace-nowrap"
                      >
                        Jump to current month
                      </button>
                    )}
                  </div>
                </div>

                {/* Prominent Overall Monthly Total */}
                <div className="md:text-right">
                  <div className="text-sm font-medium text-slate-500">
                    Overall Monthly Total
                  </div>
                  <div className="mt-1 text-4xl sm:text-5xl font-mono tabular-nums font-semibold tracking-tight text-slate-900">
                    {dataLoading ? '₹—' : formatRupees(monthlyTotal)}
                  </div>
                </div>
              </div>

              {/* Four-Category Totals Summary Strip */}
              <div
                aria-label="Category spending totals"
                className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
              >
                {EXPENSE_CATEGORIES.map((category) => {
                  const amount = categoryTotals[category];
                  const count = categoryCounts[category];
                  const share =
                    monthlyTotal > 0
                      ? Math.round((amount / monthlyTotal) * 100)
                      : 0;
                  const isActive = activeCategoryFilter === category;

                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() =>
                        setActiveCategoryFilter(isActive ? 'All' : category)
                      }
                      aria-pressed={isActive}
                      className={`text-left p-4 rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                        isActive
                          ? 'border-teal-700 bg-teal-50/50'
                          : 'border-slate-200 bg-slate-50/40 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-sm font-medium text-slate-700 truncate">
                        {category}
                      </div>
                      <div className="mt-1.5 text-2xl font-mono tabular-nums font-semibold text-slate-900">
                        {dataLoading ? '₹—' : formatRupees(amount)}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 font-mono tabular-nums">
                        <span>{share}% of total</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {count} {count === 1 ? 'entry' : 'entries'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. Add Expense Form (Date, Category, Amount in ₹) */}
            <ExpenseForm
              selectedMonth={selectedMonth}
              onAddExpense={handleAddExpense}
              amountInputRef={amountInputRef}
            />

            {/* 3. Bar Chart Showing Total Spending by Category */}
            <CategoryBarChart
              totals={categoryTotals}
              counts={categoryCounts}
              grandTotal={monthlyTotal}
              activeFilter={activeCategoryFilter}
              onSelectCategory={setActiveCategoryFilter}
              loading={dataLoading}
            />

            {/* 4. Expenses Grouped by Date */}
            <ExpenseList
              expenses={monthExpenses}
              selectedMonth={selectedMonth}
              activeFilter={activeCategoryFilter}
              onChangeFilter={setActiveCategoryFilter}
              onDeleteExpense={handleDeleteExpense}
              onFocusAddForm={focusAddForm}
              loading={dataLoading}
            />
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>ABS Business School Hostel Expense Ledger</span>
          <span>All amounts in Indian Rupees (₹)</span>
        </div>
      </footer>
    </div>
  );
}
