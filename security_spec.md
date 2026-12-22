# Creative Boost Security Specification

## 1. Data Invariants
1. **Admin Authority**: Only verified Firebase Auth users (`email_verified == true`) whose email matches the bootstrapped owner (`vgta6544@gmail.com`) or whose UID exists in `/admins/{uid}` can read/write private collections (`inquiries`, `media`, `activityLogs`, `websiteSettings/draft`, draft `projects`, unpublished `services`/`testimonials`).
2. **Public Content Isolation**: Public visitors can read ONLY `projects` where `status == 'published'`, `services` where `published == true`, `testimonials` where `published == true`, and `websiteSettings/live`.
3. **Inquiry Privacy & Integrity**: Unauthenticated visitors may `create` documents in `/inquiries/{inquiryId}` ONLY when `status == 'New'`, `adminNotes == ''`, `createdAt == request.time`, `updatedAt == request.time`, and all strings respect strict bounds. Public visitors can NEVER `get`, `list`, `update`, or `delete` any inquiry.
4. **Immutable Audit Trail**: `/activityLogs/{logId}` records require `actorUid == request.auth.uid` and `createdAt == request.time`, and can never be updated or deleted.
5. **No Self-Assigned Roles**: Users cannot create or elevate their own `/admins/{uid}` or `/users/{uid}` role.
6. **Project File Integrity**: Project deliverable uploads (`projectFileUrl`, `projectFileName`, `projectFileSize`, `projectFileMimeType`) are strictly admin-writable and bounded to 50 MB (`<= 52428800` bytes) and `<= 2048` URL characters.
7. **Stored File Chunk Integrity**: Firestore-backed binary uploads (`/storedFiles/{fileId}` and `/storedFiles/{fileId}/chunks/{chunkId}`) enforce admin-only creation (`uploadedByUid == request.auth.uid`), strict size caps (`sizeBytes <= 15728640`, `chunkCount <= 40`, chunk `data.size() <= 700000`), immutable chunks (`update: if false`), and parent-checked `public` or `admin` read visibility.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: Signed-in user with `email: 'vgta6544@gmail.com'` and `email_verified: false` attempts to read `/inquiries` or write `/projects/p1`.
2. **Shadow Field Injection on Inquiry**: Visitor submits `/inquiries/inq1` with an extra ghost key `{ ..., isAdminApproved: true }`.
3. **Inquiry Pre-Approved Status**: Visitor submits `/inquiries/inq1` with `status: 'Completed'` instead of `'New'`.
4. **Public Inquiry Listing**: Non-admin authenticated or anonymous user queries `/inquiries` via `list`.
5. **Draft Project Leakage**: Non-admin user attempts `get` or `list` on `/projects/p_draft` where `status == 'draft'`.
6. **Draft Website Settings Leakage**: Non-admin user attempts `get` on `/websiteSettings/draft`.
7. **Self-Privilege Escalation**: Non-admin user writes `/admins/{theirUid}` with `role: 'super_admin'`.
8. **ID Poisoning**: Attacker attempts `create` on `/inquiries/../../admins/evil` or a 500-char invalid ID.
9. **Timestamp Forgery**: Visitor submits `/inquiries/inq1` with backdated `createdAt` (`!= request.time`).
10. **Denial of Wallet Oversized String**: Visitor submits `/inquiries/inq1` with 50KB `description` (`> 4000` chars).
11. **Unbounded Array Injection**: Malicious write to `/projects/p1` with `technologies` array of 25 items (`> 20`).
12. **Activity Log Tampering**: User attempts to `update` or `delete` an existing `/activityLogs/{logId}` document or forge `actorUid`.
