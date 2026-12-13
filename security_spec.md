# Firestore Security Specification

## 1. Data Invariants
1. Only authenticated users with verified emails (`request.auth.token.email_verified == true`) may read private documents or perform any writes.
2. Users cannot self-assign `admin`, `peo`, or `debs` roles. Self-registration is strictly restricted to `teacher`, while `peo` and `debs` require a matching `pending` document in `/officialInvites/{inviteId}` claimed atomically (`getAfter`).
3. `admin` role is restricted to the authorized administrator account (`mulunduminarm@gmail.com`) and verified via `/admins/{uid}`.
4. PII (`email`, `phoneNumber`) in `/users/{userId}` and `/officialInvites/{inviteId}` is readable only by the record owner (`uid` or matching verified email) or System Admin.
5. `submissions` reads are strictly enforced by role scope: Teacher (own submissions), DEBS (matching `province` + `district`), PEO (matching `province`), Admin (all).
6. All `createdAt` and `updatedAt` timestamps must match `request.time`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Escalation**: Creating `/users/{uid}` with `role: "admin"` as a non-admin user.
2. **Self-PEO Escalation Without Invite**: Creating `/users/{uid}` with `role: "peo"` and empty `inviteId`.
3. **Cross-Email Invite Hijack**: Claiming `/officialInvites/{inviteId}` when `request.auth.token.email` differs from `invite.email`.
4. **Shadow Ghost Field**: Creating `/users/{uid}` with extra field `isSuperUser: true`.
5. **Owner UID Spoofing**: Creating `/submissions/{id}` with `submittedByUserId` != `request.auth.uid`.
6. **Cross-District DEBS Read**: Listing `/submissions` as a DEBS user for another district.
7. **Cross-Province PEO Read**: Listing `/submissions` as a PEO user for another province.
8. **Blanket User Directory Scrape**: Calling `list` on `/users` as a Teacher, DEBS, or PEO.
9. **Immutable Timestamp Backdating**: Creating `/submissions/{id}` with a client-supplied past `createdAt`.
10. **Oversized ID Poisoning**: Creating `/submissions/{150-char-invalid-id!}` violating `isValidId`.
11. **Unverified Email Bypass**: Attempting any write with `email_verified: false`.
12. **Non-Admin Branding Tamper**: Updating `/branding/default` as a Teacher or DEBS user.
