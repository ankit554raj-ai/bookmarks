/**
 * Phase 0: Security Rules Verification Spec ("Dirty Dozen" Payloads)
 * Verifies the 12 adversarial cases defined in security_spec.md against
 * the schema constraints mirrored from firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update';
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Bookmark Read',
    targetPath: '/users/userA/bookmarks/b1',
    operation: 'get',
    auth: null,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-Tenant List Scraping',
    targetPath: '/users/userA/bookmarks',
    operation: 'list',
    auth: { uid: 'userB', emailVerified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-Tenant Write Spoofing',
    targetPath: '/users/userA/bookmarks/b1',
    operation: 'create',
    auth: { uid: 'userB', emailVerified: true },
    payload: { id: 'b1', ownerId: 'userA', title: 'Spoof', url: 'https://example.com' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on Create',
    targetPath: '/users/userA/bookmarks/b1',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { id: 'b1', ownerId: 'userA', title: 'Test', url: 'https://example.com', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow Field Injection on Update',
    targetPath: '/users/userA/bookmarks/b1',
    operation: 'update',
    auth: { uid: 'userA', emailVerified: true },
    payload: { quotaBypass: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Owner Reassignment Attack',
    targetPath: '/users/userA/bookmarks/b1',
    operation: 'update',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userB' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Timestamp Forgery',
    targetPath: '/users/userA/bookmarks/b1',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { id: 'b1', ownerId: 'userA', createdAt: '1999-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'XSS URL Scheme Poisoning',
    targetPath: '/users/userA/bookmarks/b1',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { id: 'b1', ownerId: 'userA', title: 'XSS', url: 'javascript:alert(1)' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'ID Poisoning / Resource Exhaustion',
    targetPath: '/users/userA/bookmarks/../../bad',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { id: '../../bad', ownerId: 'userA' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Unbounded Tag Array Attack',
    targetPath: '/users/userA/bookmarks/b1',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: {
      id: 'b1',
      ownerId: 'userA',
      tagIds: Array.from({ length: 25 }, (_, i) => `tag_${i}`),
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'PII Cross-Read',
    targetPath: '/users/userA/private/profile',
    operation: 'get',
    auth: { uid: 'userB', emailVerified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unverified Email Write',
    targetPath: '/users/userA/bookmarks/b1',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: false },
    payload: { id: 'b1', ownerId: 'userA', title: 'Unverified', url: 'https://example.com' },
    expectedResult: 'PERMISSION_DENIED',
  },
];
