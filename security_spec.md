# Security Specification — হ্যাঁ-না এরিনা

## 1. Data Invariants
1. Only authenticated users with verified email (`request.auth.token.email_verified == true`) can create accounts, place wagers, or submit bKash Send Money coin requests.
2. Admin access is derived strictly from the verified bootstrapped owner email (`shimul2017s@gmail.com` with `email_verified == true`) OR an existing document at `/admins/{uid}`. Users can never self-assign `role: "admin"`.
3. A user profile document (`/users/{uid}`) contains PII (`email`, `phone`). Reads (`get` and `list`) are restricted to `isOwner(uid)` or `isAdmin()`.
4. A non-admin user can never arbitrarily increase their `coins` balance. On wager creation, `coins` may ONLY decrease atomically in the exact amount of a newly created `/wagers/{lastWagerId}` document (verified via `getAfter()` and `!exists()`).
5. Topics (`/topics/{topicId}`) are publicly readable so guests can inspect live pools, media, and countdowns. Non-admins can only atomically increment pool counters (`yesPool`/`noPool`, `yesCount`/`noCount`, `lastWagerId`) in lockstep with a verified new wager on an `active` topic.
6. Wagers (`/wagers/{wagerId}`) cannot be created on `locked`, `resolved`, or `cancelled` topics, cannot be forged with another `userId`, and must always start with `status: "pending"`, `payoutAmount: 0`, and `manualOverride: false`.
7. Coin requests (`/coinRequests/{requestId}`) must start with `status: "pending"`, match `request.auth.uid`, validate Bangladeshi mobile format `^01[3-9][0-9]{8}$`, and cannot be approved/rejected by non-admins.
8. Audit logs (`/auditLogs/{logId}`) are strictly admin-only and immutable (no updates or deletes).

## 2. The Dirty Dozen Adversarial Payloads
1. **Self-Admin Escalation**: Creating `/users/{uid}` with `{ role: "admin", coins: 100000 }`. -> `PERMISSION_DENIED`.
2. **Coin Forgery Update**: Updating `/users/{uid}` with `{ coins: 50000 }` without an admin role. -> `PERMISSION_DENIED`.
3. **Ghost Shadow Field**: Updating `/users/{uid}` with `{ displayName: "Test", isVerified: true }`. -> `PERMISSION_DENIED`.
4. **Email Spoof Attack**: Request with `token.email == "shimul2017s@gmail.com"` and `email_verified == false`. -> `PERMISSION_DENIED`.
5. **PII Blanket Read**: Non-admin user reading `/users/otherUid` or listing all `/users`. -> `PERMISSION_DENIED`.
6. **Impersonated Wager**: Creating `/wagers/w1` with `userId: "victimUid"`. -> `PERMISSION_DENIED`.
7. **Pre-Won Wager Creation**: Creating `/wagers/w2` with `status: "won"` and `payoutAmount: 9999`. -> `PERMISSION_DENIED`.
8. **Bet on Resolved Topic**: Creating `/wagers/w3` on a topic with `status: "resolved"`. -> `PERMISSION_DENIED`.
9. **Self-Approve bKash Deposit**: Non-admin updating `/coinRequests/r1` to `status: "approved"`. -> `PERMISSION_DENIED`.
10. **Invalid Phone Injection**: Creating `/coinRequests/r2` with `senderPhone: "not-a-phone"`. -> `PERMISSION_DENIED`.
11. **Topic Pool Manipulation**: Updating `/topics/t1` `commissionPercent: 0` or `status: "resolved"` as non-admin. -> `PERMISSION_DENIED`.
12. **Poisoned Document ID**: Creating `/topics/${"a".repeat(1500)}` with invalid oversized ID. -> `PERMISSION_DENIED`.
