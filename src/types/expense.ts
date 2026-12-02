export const EXPENSE_CATEGORIES = [
  'Food',
  'Hostel',
  'Books',
  'Entertainment & Others',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface ExpenseRecord {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  category: ExpenseCategory;
  amount: number;
  createdAtMs: number;
}

export interface CategoryMeta {
  name: ExpenseCategory;
  barColor: string;
  barHoverColor: string;
  textAccent: string;
  subtleSurface: string;
}

export const CATEGORY_META: Record<ExpenseCategory, CategoryMeta> = {
  Food: {
    name: 'Food',
    barColor: '#0F766E', // Deep teal
    barHoverColor: '#0D5E57',
    textAccent: 'text-teal-800',
    subtleSurface: 'bg-teal-50/70',
  },
  Hostel: {
    name: 'Hostel',
    barColor: '#1D4ED8', // Institutional royal slate-blue
    barHoverColor: '#1E40AF',
    textAccent: 'text-blue-800',
    subtleSurface: 'bg-blue-50/70',
  },
  Books: {
    name: 'Books',
    barColor: '#B45309', // Warm academic ochre
    barHoverColor: '#92400E',
    textAccent: 'text-amber-800',
    subtleSurface: 'bg-amber-50/70',
  },
  'Entertainment & Others': {
    name: 'Entertainment & Others',
    barColor: '#475569', // Cool neutral slate
    barHoverColor: '#334155',
    textAccent: 'text-slate-700',
    subtleSurface: 'bg-slate-100/80',
  },
};

// Synchronized verbatim with firebase-blueprint.json
export const BLUEPRINT_CONSTRAINTS = {
  USER_ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  USER_ID_MAX_LENGTH: 128,
  DATE_PATTERN: /^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/,
  MONTH_PATTERN: /^20[0-9]{2}-(0[1-9]|1[0-2])$/,
  CATEGORY_MAX_LENGTH: 24,
  MIN_AMOUNT: 0.01,
  MAX_AMOUNT: 1000000,
} as const;
