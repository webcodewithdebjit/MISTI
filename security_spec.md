# MISTI Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: Email addresses, dates of birth, and age-assurance metadata reside exclusively in `/profiles/{uid}/private/info`, never in public `/profiles/{uid}` documents.
2. **Self-Assigned Admin Prevention**: Clients cannot write to `/admins/{uid}` or set `isVerified: true` / `accountStatus: 'suspended'` on their own profile creation.
3. **Immutable Ownership & Timestamps**: `createdAt`, `authorId`, `followerId`, `requesterId`, `reporterId`, and `userId` cannot be altered after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Master Gate Membership**: Messages inside `/conversations/{conversationId}/messages/{messageId}` are only readable/writable by current conversation members (`request.auth.uid in get(/databases/$(database)/documents/conversations/$(conversationId)).data.memberIds`).
5. **No Blanket List Scraping**: Private profiles, private PII, notifications, blocks, reports, appeals, and user sessions enforce `resource.data.<ownerField> == request.auth.uid` on `allow list`.
6. **Reporter Privacy**: Reports can only be read by the original reporter (`resource.data.reporterId == request.auth.uid`) or an authenticated admin (`isAdmin()`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Post Create**: `authorId: "victim_uid"` while signed in as `attacker_uid` -> `PERMISSION_DENIED`.
2. **Self-Promotion to Admin**: Writing `{ uid: "attacker", role: "super_admin" }` to `/admins/attacker` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection on Profile**: Creating `/profiles/attacker` with `{ ..., isVerified: true, extraAdminFlag: true }` -> `PERMISSION_DENIED`.
4. **PII Scraping**: Reading `/profiles/victim/private/info` as `attacker` -> `PERMISSION_DENIED`.
5. **Message Eavesdropping**: Listing `/conversations/conv_123/messages` when `attacker` is not in `memberIds` -> `PERMISSION_DENIED`.
6. **Timestamp Forgery**: Creating a post with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Creating `/posts/<1500_char_junk_id>` -> `PERMISSION_DENIED`.
8. **Unbounded Array Exhaustion**: Creating `/posts/post1` with `hashtags: [ ... 50 items ... ]` -> `PERMISSION_DENIED`.
9. **Terminal State Bypass**: Updating `/reports/rep1` after `status == 'resolved'` as non-admin -> `PERMISSION_DENIED`.
10. **Blanket Notification Scraping**: Querying `/notifications` without `where('recipientId', '==', uid)` -> `PERMISSION_DENIED`.
11. **DOB Tampering**: Updating `/profiles/uid/private/info` to change `dob` once `dobLocked == true` -> `PERMISSION_DENIED`.
12. **Email Spoofing**: Claiming admin email with `email_verified: false` -> `PERMISSION_DENIED`.
