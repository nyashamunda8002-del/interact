# Firestore Security Specification — Interact Club Regalia Portal

## 1. Data Invariants
1. Every document in `/orders/{orderId}` must have a valid alphanumeric/hyphen/underscore `orderId` (`<= 128` chars), strict schema keys (`firstName`, `surname`, `username`, `items`, `totalQuantity`, `status`, `createdAt`), and bounded field lengths.
2. Newly created orders must always initialize with `status == 'Pending'` and `createdAt == request.time`. Members cannot forge timestamps or mark orders `'Confirmed'`/`'Collected'`.
3. `items` is strictly bounded (`1 <= items.size() <= 16`) and validated for product ID (`hood`, `sweater`, `shirt`, `westcoat`), size (`L`, `XL`, `2XL`, `3XL`), and integer quantity (`1 <= quantity <= 50`).
4. Orders contain member identity fields (`firstName`, `surname`, `username`) and are therefore strictly unreadable (`get`, `list`) and unmodifiable (`update`, `delete`) by unauthenticated visitors or non-admin users.
5. Only verified administrators (`isAdmin()`, requiring `request.auth.token.email_verified == true` and matching the primary club executive email or an entry in `/admins/{uid}`) may read, list, update status, or delete orders.
6. Only the verified primary administrator may add or remove entries in `/admins/{adminId}`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Create**: `{ ...validOrder, isAdminApproved: true }` -> `PERMISSION_DENIED` (`hasOnly` rejects unknown keys).
2. **Status Spoofing on Create**: `{ ...validOrder, status: 'Confirmed' }` -> `PERMISSION_DENIED` (`status == 'Pending'` enforced on create).
3. **Timestamp Backdating**: `{ ...validOrder, createdAt: '2020-01-01T00:00:00Z' }` -> `PERMISSION_DENIED` (`createdAt == request.time` enforced).
4. **Invalid Product ID**: `{ ...validOrder, items: [{ productId: 'jacket', productName: 'Jacket', size: 'L', quantity: 1 }] }` -> `PERMISSION_DENIED`.
5. **Invalid Size**: `{ ...validOrder, items: [{ productId: 'hood', productName: 'Hood', size: 'XS', quantity: 1 }] }` -> `PERMISSION_DENIED`.
6. **Negative or Zero Quantity**: `{ ...validOrder, items: [{ productId: 'hood', productName: 'Hood', size: 'L', quantity: 0 }] }` -> `PERMISSION_DENIED`.
7. **Unbounded Array / Denial of Wallet**: `items` with 25 entries (`> 16`) -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Creating `/orders/invalid$id*with*bad*chars` or >128 chars -> `PERMISSION_DENIED`.
9. **Unauthorized Order Listing (PII Leak)**: Unauthenticated or non-admin `list` on `/orders` -> `PERMISSION_DENIED`.
10. **Email Spoofing Attack**: Signed-in user with matching admin email but `email_verified: false` -> `PERMISSION_DENIED`.
11. **Non-Admin Status Tampering**: Signed-in non-admin attempts `updateDoc` on `/orders/{id}` -> `PERMISSION_DENIED`.
12. **Privilege Self-Escalation**: Non-admin user writes `/admins/{theirUid}` -> `PERMISSION_DENIED`.
