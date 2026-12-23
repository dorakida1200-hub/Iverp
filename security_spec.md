# Security Specification — Moscool Open Public Multiplayer (No Account Required)

## Access Model
The user explicitly requested that Moscool be **100% open to the public without requiring any account, login, or permission prompt**.
To keep the database safe from abuse, data corruption, resource exhaustion, and PII leaks under open public access:
1. **Zero PII Stored**: No emails, phone numbers, addresses, or private account records exist in Firestore (`/userPrivate` is permanently denied with `allow read, write: if false`). Friends & matches remain strictly local in the user's browser `localStorage`.
2. **Strict Schema, Type, Size & Regex Enforcement**: Every write must pass a standalone `isValid[Entity]()` blueprint enforcing exact allowed keys (`hasAll` + `hasOnly`), string length caps, numeric coordinate bounds, allowlisted enums, and ID regex (`^[a-zA-Z0-9_\-]+$`).
3. **Server Timestamp Integrity**: Every `createdAt`, `updatedAt`, and `lastSeenAt` field must equal `request.time`.
4. **Master Gate & Referential Integrity**: Subcollections (`/players/{playerId}/interactions`, `/rooms/{roomId}/messages`, `/dmThreads/{threadId}/messages`) validate parent existence via `exists(...)` / `get(...)`, and directed events verify both sender and target exist in `/players`.
5. **Bounded Queries & Immutability**: All `allow list` rules enforce `request.query.limit` bounds (and `existing().online == true` on `/players`), `createdAt` / `uid` / `participantIds` are immutable, `delete` is disabled on `/players`, `/rooms`, `/messages`, and `/dmThreads`, and `viewOnce` photo consumption is terminally locked once `viewed == true`.

## Data Invariants
1. A `/players/{playerId}` document must have `uid == playerId`, valid room enum, bounded `x`/`z` (`[-220, 220]`), valid avatar map, and `lastSeenAt == request.time`.
2. A `/players/{playerId}/interactions/{interactionId}` document must have `toId == playerId`, `fromId != playerId`, and both `fromId` and `playerId` must exist in `/players`.
3. A `/rooms/{roomId}/messages/{messageId}` document must belong to an allowlisted room that exists in `/rooms`, have `senderId` existing in `/players`, and text length `1..180`.
4. A `/dmThreads/{threadId}` document must have deterministic sorted ID `participantIds[0] + '_' + participantIds[1]`, `participantIds[0] < participantIds[1]`, `lastSenderId in participantIds`, and both participants existing in `/players`.
5. A `/dmThreads/{threadId}/messages/{messageId}` document must have `senderId` in the parent thread's `participantIds`, and view-once photo updates are locked once `viewed == true`.

## The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on Player**: Creating `/players/g_abc` with extra key `isAdmin: true`.
2. **ID Mismatch Spoofing**: Creating `/players/g_abc` with `uid: "g_other"`.
3. **Coordinate Overflow**: Updating `/players/g_abc` with `x: 999999`.
4. **Backdated Timestamp**: Creating `/players/g_abc` with a client-forged `createdAt` != `request.time`.
5. **Path ID Poisoning**: Creating `/players/bad$id/with/slash` or 200-char ID.
6. **Unbounded List Scrape**: Querying `/players` without `limit(<= 50)` or without `where('online', '==', true)`.
7. **Orphan Room Message**: Posting to `/rooms/invalid_room/messages/m1` or with nonexistent `senderId`.
8. **Self-Interaction Spam**: Creating `/players/g_abc/interactions/i1` with `fromId == "g_abc"`.
9. **DM Thread ID Manipulation**: Creating `/dmThreads/random_id` that does not equal `p0 + '_' + p1`.
10. **DM Outsider Message**: Creating a message in `/dmThreads/g_a_g_b/messages/m1` with `senderId: "g_c"`.
11. **View-Once Replay Tampering**: Updating a `viewOnce` photo message after `viewed == true`, or changing `text`/`senderId`.
12. **PII / Private Collection Access**: Reading or writing `/userPrivate/anything` or any unlisted collection.
