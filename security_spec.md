# Security Specification — Maha-TET Abhyasika

## 1. Data Invariants
1. `users/{userId}` can only be read by the document owner (`uid == request.auth.uid`) or a verified admin (`isAdmin()`). `list` on `users` is strictly restricted to admins.
2. On user registration (`create` on `users/{userId}`), non-admins cannot set `role` to `'admin'`; `role` must equal `'student'`, and `uid` must equal `request.auth.uid`.
3. `users/{userId}` updates enforce immutability of `uid`, `createdAt`, and (for non-admins) `role`. Only admins can modify another user's `plan` or `role`.
4. `questions/{questionId}` writes (`create`, `update`, `delete`) are strictly restricted to verified admins (`isAdmin()`). Reads (`get`, `list`) are restricted to signed-in users, and `list` enforces Free-vs-Paid tier isolation (`isAdmin()`, `'paid'` plan in `users/{uid}`, or `subjectId == 'cdp' && chapterNo == 1`).
5. `testAttempts/{attemptId}` is strictly append-only (`update: if false`, `delete: if isAdmin()`), tied to `userId == request.auth.uid`, and `list`/`get` restricted to owner or admin.
6. `studyProgress/{userId}/subjects/{subjectId}` is strictly owned by `userId == request.auth.uid` (or readable by admin), with bounded arrays and server timestamps (`request.time`).
7. Every string, array, and integer has explicit boundary limits (`size()`, numeric range) and `hasAll` / `hasOnly` key checks.

## 2. Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated read on `/users/{uid}` -> Denied (`isSignedIn()`).
2. Student A reading Student B's `/users/{uidB}` (PII mobile leak) -> Denied (`isOwner` / `isAdmin`).
3. Student listing `/users` collection -> Denied (`allow list: if isAdmin()`).
4. Student registering with `"role": "admin"` -> Denied (`incoming().role == 'student'`).
5. Student updating own `/users/{uid}` with `"role": "admin"` -> Denied (`incoming().role == existing().role`).
6. Student injecting shadow field `"isVerified": true` on `/users/{uid}` -> Denied (`hasOnly`).
7. Spoofed admin token with `email == 'tmamkatipl@gmail.com'` and `email_verified == false` -> Denied (`email_verified == true`).
8. Non-admin creating or deleting a document in `/questions/{qid}` -> Denied (`isAdmin()`).
9. Free-plan student querying `/questions` for Paid subject (`subjectId == 'science'`) -> Denied (`allow list` enforces plan check).
10. Student modifying or deleting an existing `/testAttempts/{id}` -> Denied (`update: false`, `delete: isAdmin()`).
11. Student creating a `testAttempt` with `userId` set to another student's UID -> Denied (`incoming().userId == request.auth.uid`).
12. Poisoned 2KB `questionId` or `name` string exceeding `maxLength` -> Denied (`isValidId` / `.size() <= 80`).
