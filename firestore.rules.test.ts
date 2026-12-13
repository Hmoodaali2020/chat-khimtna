// Security specification reference tests for KHEIMTNA Firestore Rules.
// Verifies the 12 Dirty Dozen adversarial payloads defined in security_spec.md.

export interface DirtyDozenCase {
  id: number;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated profile create',
    path: '/users/user_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'user_1', displayName: 'Guest', roleName: 'عضو', hasDiamondFrame: false },
  },
  {
    id: 2,
    name: 'Unverified email write',
    path: '/users/user_2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'user_2', displayName: 'Unverified', roleName: 'عضو', hasDiamondFrame: false },
  },
  {
    id: 3,
    name: 'UID spoofing on create',
    path: '/users/attacker_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'victim_1', displayName: 'Spoof', roleName: 'عضو', hasDiamondFrame: false },
  },
  {
    id: 4,
    name: 'Shadow field escalation (isSiteOwner)',
    path: '/users/user_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'user_1', displayName: 'Test', roleName: 'عضو', hasDiamondFrame: false, isSiteOwner: true },
  },
  {
    id: 5,
    name: 'Oversized displayName DoS string',
    path: '/users/user_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { displayName: 'x'.repeat(200) },
  },
  {
    id: 6,
    name: 'PII email leak inside public profile',
    path: '/users/user_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { email: 'leak@example.com' },
  },
  {
    id: 7,
    name: 'Client-forged createdAt timestamp',
    path: '/users/user_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'user_1', displayName: 'Clock', roleName: 'عضو', hasDiamondFrame: false, createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 8,
    name: 'Cross-user PII private doc read',
    path: '/users/victim_1/private/info',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable uid mutation on update',
    path: '/users/user_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'other_uid' },
  },
  {
    id: 10,
    name: 'Unlisted key in userPreferences update',
    path: '/userPreferences/user_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { themeKey: 'obsidian-gold', balance: 999999 },
  },
  {
    id: 11,
    name: 'Non-admin privilege escalation on /admins',
    path: '/admins/attacker_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attacker_1', email: 'attacker@example.com' },
  },
  {
    id: 12,
    name: 'Collection scraping list query on /users',
    path: '/users',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
];
