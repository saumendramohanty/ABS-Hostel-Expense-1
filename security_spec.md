# Security Specification: ABS Hostel Expense Tracker

## 1. Data Invariants

1. **Strict Ownership**: Every expense document in `/expenses/{expenseId}` belongs to a single verified Firebase Auth user (`userId == request.auth.uid` and `request.auth.token.email_verified == true`). No user may read, list, create, update, or delete another user's expenses.
2. **Valid Document IDs**: Every `expenseId` and `userId` must match `^[a-zA-Z0-9_\-]+$` with length `<= 128` to prevent path traversal or resource-exhaustion poisoning.
3. **Strict Schema & Allowed Categories**: Only the exact 6 fields (`userId`, `date`, `month`, `category`, `amount`, `createdAt`) are permitted. `category` is restricted to `Food`, `Hostel`, `Books`, or `Entertainment & Others`.
4. **Calendar & Month Consistency**: `date` must match `YYYY-MM-DD`, `month` must match `YYYY-MM`, and `month` must equal the first 7 characters of `date`.
5. **Bounded Positive Monetary Amounts**: `amount` must be an integer or float strictly greater than `0` and at most `1000000`.
6. **Temporal & Ownership Immutability**: `createdAt` must equal `request.time` on creation. On update, `userId` and `createdAt` are immutable, and only `date`, `month`, `category`, and `amount` may be modified.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Unauthenticated Create**: Create `/expenses/exp1` with `request.auth = null`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Create `/expenses/exp2` with `request.auth.token.email_verified = false`. Expected: `PERMISSION_DENIED`.
3. **Identity Spoofing on Create**: User A (`uid: "userA"`) creates `/expenses/exp3` with `userId: "userB"`. Expected: `PERMISSION_DENIED`.
4. **Ghost / Shadow Field Injection**: Authenticated User A creates `/expenses/exp4` with all valid fields plus `isAdmin: true`. Expected: `PERMISSION_DENIED`.
5. **Invalid Category Injection**: User A creates `/expenses/exp5` with `category: "Crypto"`. Expected: `PERMISSION_DENIED`.
6. **Negative / Zero Amount**: User A creates `/expenses/exp6` with `amount: -500` or `amount: 0`. Expected: `PERMISSION_DENIED`.
7. **Denial-of-Wallet Oversized Amount / String**: User A creates `/expenses/exp7` with `amount: 999999999` or a 10KB string in `category`. Expected: `PERMISSION_DENIED`.
8. **Client-Forged Timestamp**: User A creates `/expenses/exp8` with `createdAt` set to a past client timestamp instead of `request.time`. Expected: `PERMISSION_DENIED`.
9. **Date/Month Mismatch**: User A creates `/expenses/exp9` with `date: "2026-11-27"` and `month: "2026-10"`. Expected: `PERMISSION_DENIED`.
10. **ID Poisoning**: User A attempts to create `/expenses/invalid$id..` with special characters. Expected: `PERMISSION_DENIED`.
11. **Cross-User Read / Delete**: User B attempts to `get` or `delete` User A's `/expenses/exp_valid`. Expected: `PERMISSION_DENIED`.
12. **Immutable Field Hijack on Update**: User A attempts to update `/expenses/exp_valid` to change `userId` or `createdAt`. Expected: `PERMISSION_DENIED`.
