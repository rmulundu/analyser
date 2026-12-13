// Negative security assertions aligned with security_spec.md
export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Self-Admin Escalation', path: '/users/u1', payload: { role: 'admin', status: 'active' }, expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Self-PEO Escalation Without Invite', path: '/users/u1', payload: { role: 'peo', inviteId: '' }, expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Cross-Email Invite Hijack', path: '/officialInvites/inv1', payload: { status: 'claimed', claimedByUid: 'attacker' }, expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow Ghost Field', path: '/users/u1', payload: { role: 'teacher', isSuperUser: true }, expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Owner UID Spoofing', path: '/submissions/sub1', payload: { submittedByUserId: 'other-uid' }, expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Cross-District DEBS Read', path: '/submissions', query: { province: 'Luapula', district: 'Samfya' }, expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Cross-Province PEO Read', path: '/submissions', query: { province: 'Copperbelt' }, expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Blanket User Directory Scrape', path: '/users', operation: 'list', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Immutable Timestamp Backdating', path: '/submissions/sub1', payload: { createdAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Oversized ID Poisoning', path: `/submissions/${'a'.repeat(140)}`, payload: {}, expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Unverified Email Bypass', path: '/users/u1', auth: { email_verified: false }, expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Non-Admin Branding Tamper', path: '/branding/default', payload: { organizationName: 'Tampered' }, expected: 'PERMISSION_DENIED' },
] as const;
