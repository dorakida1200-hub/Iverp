# Security Specification & Payload-First TDD — Moscool Real-Time Multiplayer

## 1. Data Invariants
1. **Identity Integrity**: Every player document `/players/{playerId}` and `/userPrivate/{userId}` can only be created or mutated by `request.auth.uid == playerId` with `email_verified == true`.
2. **No PII Leakage**: `/players/{playerId}` never stores email, phone, or address. Offline player records cannot be scraped via `list` (`allow list` requires `existing().online == true`).
3. **Owner-Only Private Graph**: `/userPrivate/{userId}` denies `list` completely and restricts `get`/`create`/`update`/`delete` exclusively to `request.auth.uid == userId`.
4. **Master Gate on Subcollections**:
   - `/rooms/{roomId}/messages/{messageId}` verifies the parent `/rooms/{roomId}` exists, `roomId` is a valid scene ID, and `senderId == request.auth.uid`.
   - `/dmThreads/{threadId}/messages/{messageId}` reads parent `/dmThreads/{threadId}` via `get()` and requires `request.auth.uid in parent.participantIds`.
5. **Temporal Integrity**: All `createdAt`, `updatedAt`, and `lastSeenAt` fields must strictly equal `request.time`.
6. **Immutability**: `uid`, `senderId`, `fromId`, `toId`, `participantIds`, `roomId`, and `createdAt` can never change after creation.
7. **Terminal View-Once Locking**: On `/dmThreads/{threadId}/messages/{messageId}`, once `viewed == true`, no further updates are permitted; only a recipient (`senderId != request.auth.uid`) can mark `viewOnce == true` messages as `viewed: true` and wipe `imageUrl: ''`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated player write**: `POST /players/u1` with `auth: null`.
2. **Unverified email write**: `POST /players/u1` with `email_verified: false`.
3. **Identity spoofing**: User `u1` creating `/players/u2` or setting `uid: "u2"`.
4. **Shadow field injection**: Creating `/players/u1` with extra ghost field `isAdmin: true`.
5. **Oversized string poisoning**: Creating `/rooms/street/messages/m1` with `text` length > 180 chars.
6. **ID poisoning**: Creating `/interactions/../../bad$id` with invalid characters or length > 128.
7. **Client-forged timestamp**: Creating `/rooms/street/messages/m1` with client timestamp instead of `request.time`.
8. **Immutable field tampering**: Updating `/players/u1` and modifying `createdAt` or `uid`.
9. **Private graph eavesdropping**: User `u2` attempting `get` or `list` on `/userPrivate/u1`.
10. **DM unauthorized intrusion**: User `u3` reading or writing `/dmThreads/u1_u2/messages/m1` where `u3` is not in `participantIds`.
11. **Terminal state bypass**: Re-opening a view-once photo by updating `viewed: false` after `viewed` is already `true`.
12. **Blanket query scraping**: Attempting `list` on `/interactions` without filtering `toId == request.auth.uid` or listing offline `/players`.
