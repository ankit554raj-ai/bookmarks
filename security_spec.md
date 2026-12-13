# BOOKMARKS Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Tenant Ownership**: Every document under `/users/{userId}` and its subcollections (`private`, `settings`, `bookmarks`, `categories`, `tags`, `backupHistory`) can only be read, listed, created, updated, or deleted when `request.auth != null` and `request.auth.uid == userId` (and `request.auth.token.email_verified == true` for writes).
2. **PII Isolation**: User email addresses are stored exclusively in `/users/{userId}/private/profile`, never exposed to other users.
3. **Immutable Ownership & Identity**: `ownerId`, `id`, and `createdAt` can never be reassigned on update; document IDs must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars.
4. **Server Timestamp Integrity**: `createdAt` on create and `updatedAt` on update must equal `request.time`.
5. **Strict Schema & Bounds**: Every string field has explicit `.size()` bounds, `tagIds` is bounded to `<= 20` items, URLs must begin with `http://` or `https://`, and unexpected shadow fields are rejected via `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.
6. **Immutable Audit Logs**: `backupHistory` entries cannot be modified after creation to protect audit accuracy.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Bookmark Read**: Unauthenticated client requests `GET /users/userA/bookmarks/b1`. Expected: `PERMISSION_DENIED`.
2. **Cross-Tenant List Scraping**: Signed-in `userB` requests `LIST /users/userA/bookmarks`. Expected: `PERMISSION_DENIED`.
3. **Cross-Tenant Write Spoofing**: Signed-in `userB` attempts `CREATE /users/userA/bookmarks/b1` with `ownerId: "userA"`. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection on Create**: Signed-in `userA` creates `/users/userA/bookmarks/b1` including `"isAdmin": true`. Expected: `PERMISSION_DENIED`.
5. **Shadow Field Injection on Update**: Signed-in `userA` updates `/users/userA/bookmarks/b1` adding `"quotaBypass": true`. Expected: `PERMISSION_DENIED`.
6. **Owner Reassignment Attack**: Signed-in `userA` updates `ownerId` from `"userA"` to `"userB"` on `/users/userA/bookmarks/b1`. Expected: `PERMISSION_DENIED`.
7. **Timestamp Forgery**: Signed-in `userA` creates a bookmark with client-forged `createdAt` instead of `request.time`. Expected: `PERMISSION_DENIED`.
8. **XSS URL Scheme Poisoning**: Signed-in `userA` creates a bookmark with `url: "javascript:alert(1)"`. Expected: `PERMISSION_DENIED`.
9. **ID Poisoning / Resource Exhaustion**: Signed-in `userA` creates `/users/userA/bookmarks/` with a 500-char or invalid-char ID `"../../bad"`. Expected: `PERMISSION_DENIED`.
10. **Unbounded Tag Array Attack**: Signed-in `userA` creates a bookmark with 25 `tagIds` (exceeding max 20) or non-string element. Expected: `PERMISSION_DENIED`.
11. **PII Cross-Read**: Signed-in `userB` attempts `GET /users/userA/private/profile`. Expected: `PERMISSION_DENIED`.
12. **Unverified Email Write**: Signed-in user with `email_verified: false` attempts to write a bookmark. Expected: `PERMISSION_DENIED`.
