/**
 * Security Rules Verification Suite — Dirty Dozen Adversarial Payloads
 * Matches security_spec.md and firestore.rules for /expenses/{expenseId}.
 * Intended to be run against the Firestore Rules Emulator when available.
 */

export interface DirtyDozenTestCase {
  id: number;
  name: string;
  operation: 'create' | 'get' | 'update' | 'delete' | 'list';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

const VALID_BASE = {
  userId: 'userA',
  date: '2026-11-27',
  month: '2026-11',
  category: 'Food',
  amount: 180,
};

export const DIRTY_DOZEN_CASES: DirtyDozenTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Create',
    operation: 'create',
    path: 'expenses/exp1',
    auth: null,
    payload: { ...VALID_BASE },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Spoof',
    operation: 'create',
    path: 'expenses/exp2',
    auth: { uid: 'userA', email_verified: false },
    payload: { ...VALID_BASE },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Identity Spoofing on Create',
    operation: 'create',
    path: 'expenses/exp3',
    auth: { uid: 'userA', email_verified: true },
    payload: { ...VALID_BASE, userId: 'userB' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Ghost / Shadow Field Injection',
    operation: 'create',
    path: 'expenses/exp4',
    auth: { uid: 'userA', email_verified: true },
    payload: { ...VALID_BASE, isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Invalid Category Injection',
    operation: 'create',
    path: 'expenses/exp5',
    auth: { uid: 'userA', email_verified: true },
    payload: { ...VALID_BASE, category: 'Crypto' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Negative or Zero Amount',
    operation: 'create',
    path: 'expenses/exp6',
    auth: { uid: 'userA', email_verified: true },
    payload: { ...VALID_BASE, amount: -500 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Denial-of-Wallet Oversized Amount',
    operation: 'create',
    path: 'expenses/exp7',
    auth: { uid: 'userA', email_verified: true },
    payload: { ...VALID_BASE, amount: 999999999 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-Forged Timestamp',
    operation: 'create',
    path: 'expenses/exp8',
    auth: { uid: 'userA', email_verified: true },
    payload: { ...VALID_BASE, createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Date and Month Mismatch',
    operation: 'create',
    path: 'expenses/exp9',
    auth: { uid: 'userA', email_verified: true },
    payload: { ...VALID_BASE, date: '2026-11-27', month: '2026-10' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'ID Poisoning via Invalid Characters',
    operation: 'create',
    path: 'expenses/invalid$id..',
    auth: { uid: 'userA', email_verified: true },
    payload: { ...VALID_BASE },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Cross-User Read / Delete',
    operation: 'delete',
    path: 'expenses/exp_valid_userA',
    auth: { uid: 'userB', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Immutable Field Hijack on Update',
    operation: 'update',
    path: 'expenses/exp_valid_userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { ...VALID_BASE, userId: 'userB' },
    expectedResult: 'PERMISSION_DENIED',
  },
];
