# GeoScout Firestore Security Specification

## Data Invariants
1. Private PII (`email`) exists strictly inside `/users/{userId}` and is readable only by the owning student (`request.auth.uid == userId`).
2. Public ranking documents in `/leaderboard/{userId}` never contain `email`, phone numbers, or other PII.
3. Initial leaderboard documents must start with `points == 0`, `level == 1`, `correctCount == 0`, `wrongCount == 0`, `streak == 0`, and `bestStreak == 0`.
4. Score updates on `/leaderboard/{userId}` are strictly bounded per request (`points` delta `0..40` for quiz attempt, `1..15` for bonus question) and cannot decrement totals or spoof `userId` / `createdAt`.
5. Every `/users/{userId}/quizAttempts/{attemptId}` document requires its parent `/users/{userId}` to exist, belongs to `userId`, is strictly validated against the 12 rock keys, and is immutable after creation.
6. All timestamps (`createdAt`, `updatedAt`) must equal `request.time`.
7. All document IDs match `^[a-zA-Z0-9_-]+$` and are at most 128 characters.

## Dirty Dozen Adversarial Payloads
1. **Cross-user read on `/users/{otherUid}`** -> PERMISSION_DENIED (owner-only PII gate).
2. **Unauthenticated read on `/leaderboard/{uid}`** -> PERMISSION_DENIED (`isSignedIn()` required).
3. **Spoofed `userId` on `/users/{uid}` create** -> PERMISSION_DENIED (`incoming().userId == request.auth.uid`).
4. **Shadow field `isAdmin: true` on `/users/{uid}` create** -> PERMISSION_DENIED (`keys().hasOnly(...)`).
5. **Unverified email write on `/leaderboard/{uid}`** -> PERMISSION_DENIED (`email_verified == true`).
6. **Starting leaderboard with `points: 9999`** -> PERMISSION_DENIED (create enforces zeroed initial stats).
7. **Adding `email` field to `/leaderboard/{uid}`** -> PERMISSION_DENIED (`keys().hasOnly(...)`).
8. **Score jump `points + 500` in one update** -> PERMISSION_DENIED (bounded delta `<= 40`).
9. **Client-forged `createdAt` timestamp** -> PERMISSION_DENIED (`createdAt == request.time`).
10. **Invalid rock key `"unobtanium"` in `quizAttempts`** -> PERMISSION_DENIED (enum allowlist of 12 rocks).
11. **Modifying or deleting an existing `quizAttempt`** -> PERMISSION_DENIED (immutable subcollection).
12. **Oversized `displayName` (5000 chars) or poisoned document ID** -> PERMISSION_DENIED (`size()` and `isValidId()` checks).
