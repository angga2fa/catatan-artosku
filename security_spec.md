# AnggaFinance Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. Every document in `/users/{userId}` and its subcollections (`private`, `wallets`, `categories`, `transactions`, `budgets`, `goals`, `debts`, `bills`) belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId` and `data.ownerId == request.auth.uid`.
2. No user can read, list, create, update, or delete another user's profile, PII (`private/info`), or financial documents.
3. All document IDs (`userId`, `docId`, `walletId`, `categoryId`, `transactionId`, `budgetId`, `goalId`, `debtId`, `billId`) must match `^[a-zA-Z0-9_\-]+$` with maximum length 128 characters.
4. `ownerId` and `createdAt` are immutable once created. `createdAt == request.time` on creation and `updatedAt == request.time` on creation and every update.
5. Every entity enforces strict key allowlists (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` per named action on update), explicit type assertions, regex guards on colors/dates/months, and explicit `.size()` bounds on every string.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Cross-User Profile Read**: Authenticated User B reads `/users/userA`.
2. **Cross-User PII Leak**: Authenticated User B reads `/users/userA/private/info`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` creates `/users/userA/wallets/wal-1`.
4. **Identity Spoofing on Create**: User A writes `/users/userA/transactions/tx-1` with `ownerId: "userB"`.
5. **Shadow Field Injection ("Ghost Field")**: User A creates `/users/userA` with extra field `isAdmin: true` or `role: "superadmin"`.
6. **Document ID Poisoning**: User A creates `/users/userA/wallets/` with an ID containing spaces/slashes or >128 characters.
7. **Timestamp Forgery on Create**: User A creates `/users/userA/wallets/wal-1` with `createdAt` set to a past date instead of `request.time`.
8. **Immutable Field Tampering on Update**: User A updates `/users/userA/wallets/wal-1` trying to mutate `ownerId` or `createdAt`.
9. **Value Poisoning on Allowed Update Key**: User A updates `/users/userA` `name` with a 500-character string or non-string boolean.
10. **Invalid Enum / Negative Transaction Amount**: User A creates `/users/userA/transactions/tx-1` with `type: "hacked"` or `amount: -5000`.
11. **Oversized Avatar / String DoW Attack**: User A updates `/users/userA` `avatarUrl` with >400,000 characters or `note` with >200 characters.
12. **Blanket List Query Scraping**: User B runs `collection('/users/userA/transactions')` without `ownerId == userB.uid`.

## 3. Verification Test Plan (`firestore.rules.test.ts` Reference Spec)
- Verify unauthenticated access to any path fails with `PERMISSION_DENIED`.
- Verify all 12 Dirty Dozen payloads above fail with `PERMISSION_DENIED`.
- Verify legitimate verified owner CRUD operations with `serverTimestamp()` and strict field schemas succeed.
