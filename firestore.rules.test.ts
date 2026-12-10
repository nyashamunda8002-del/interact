/**
 * Security Rules Specification Verification Tests (Dirty Dozen Scenarios)
 * Documents expected PERMISSION_DENIED outcomes for adversarial payloads against firestore.rules.
 */
export const DIRTY_DOZEN_CASES = [
  { name: 'Shadow field injection on /orders create', expected: 'PERMISSION_DENIED' },
  { name: 'Status spoofing (Confirmed on create)', expected: 'PERMISSION_DENIED' },
  { name: 'Timestamp backdating on create', expected: 'PERMISSION_DENIED' },
  { name: 'Invalid regalia productId', expected: 'PERMISSION_DENIED' },
  { name: 'Invalid regalia size (XS)', expected: 'PERMISSION_DENIED' },
  { name: 'Zero or negative item quantity', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized items array (> 16)', expected: 'PERMISSION_DENIED' },
  { name: 'Document ID poisoning (> 128 chars or special chars)', expected: 'PERMISSION_DENIED' },
  { name: 'Unauthorized list query on /orders', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email spoofing admin email', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin update on order status', expected: 'PERMISSION_DENIED' },
  { name: 'Privilege self-escalation in /admins', expected: 'PERMISSION_DENIED' },
] as const;
