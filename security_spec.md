# KHEIMTNA Firestore Security Specification (Phase 0 & Phase 5)

## 1. Data Invariants
1. Default-deny catch-all at `/databases/{database}/documents/{document=**}` blocks all unlisted collections (including `test/connection` health probe which cleanly verifies server connectivity without exposing data).
2. PII (`email`, `emailConfirmed`) is strictly isolated in `/users/{userId}/private/{docId}` and never stored inside `/users/{userId}` or `/userPreferences/{userId}`.
3. Users can only create/update their own `/users/{userId}`, `/users/{userId}/private/{docId}`, and `/userPreferences/{userId}` documents when authenticated with `request.auth.token.email_verified == true`.
4. `uid` and `createdAt` are immutable on updates; `createdAt == request.time` on create and `updatedAt == request.time` on update.
5. `isValidId()` rejects oversized (>128 chars) or malformed IDs on every single-doc operation.
6. No blanket `allow list` rules exist anywhere in the ruleset.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Yield PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/u1`
2. Unverified email token (`email_verified: false`) writing to `/users/u1`
3. Spoofed `uid` mismatch (`{ uid: "victim" }` written to `/users/attacker`)
4. Shadow/ghost field injection (`{ ..., isSiteOwner: true }` or `{ ..., role: "admin" }`) on create or update
5. Oversized `displayName` (> 80 chars) or `avatarUrl` (> 512 chars) DoS payload
6. PII injection (`email` field) inside public `/users/{userId}`
7. Client-forged timestamp (`createdAt` or `updatedAt` != `request.time`)
8. Cross-user read/write to `/users/victim/private/info`
9. Modifying immutable `uid` or `createdAt` during update
10. Unlisted `affectedKeys()` mutation on `/userPreferences/{userId}`
11. Unauthenticated or non-admin write to `/admins/{uid}`
12. Collection scraping via `list` query on `/users` or `/userPreferences`
