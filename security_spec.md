# Security Specification & Payload-First Threat Model (AkademiaOS)

## 1. Data Invariants
1. **PII Isolation (RODO)**: Personal identifiers (`email`, `studentIndexNumber`, `universitySystemId`, RODO consent flags) are stored exclusively in `/users/{userId}/private/{docId}` and are readable/writable ONLY by `isOwner(userId)` or `isChiefAdmin()` (the app owner and `/admins`).
2. **No Self-Assigned Admin Privileges**: Users creating `/users/{userId}` can only assign `role` in `['student', 'researcher']` (never `'admin'`), and cannot mutate `role` to `'admin'` on update. Admin status is resolved solely from `/admins/{uid}`, the verified bootstrap email (both chief admins), or `/stnMembers/{email}`.
   - **STN members** (`/stnMembers/{email}`, matched to the verified sign-in e-mail) are admins who also run their own research. They cannot read others' private data, change roles, edit the member list, or approve their own expenses and reports.
3. **Master Gate Relational Sync**:
   - `/circles/{circleId}/applications/{applicationId}` requires `/circles/{circleId}` to exist.
   - `/projects/{projectId}/expenses/{expenseId}` requires `/projects/{projectId}` to exist and caller to be the project owner or an admin.
4. **Terminal State Locking**: Once a `DeaneryReport` reaches `status == 'approved'`, a `ResearchProject` reaches `status == 'completed'`, or a `ResourceReservation` reaches `status == 'cancelled'`, non-admin users cannot modify it.
5. **Temporal Integrity & Immutability**: `createdAt` and `updatedAt` must equal `request.time` on create; `createdAt` and `ownerId`/`userId` are immutable on update.
6. **Circle Accounts**: A new circle starts as `pending`; only an admin makes it `active`. The owner names board members (`managerIds`), who can edit the page and handle recruitment but cannot change budgets, status or `managerIds`.
7. **Public Circle Pages**: `/circlePages/{slug}` is the only data readable without signing in, and only while its circle is `active`, has `pagePublished == true` and points to that `slug`. The collection cannot be listed. Page text is always rendered as text; links are limited to `http(s)`.
8. **Profiles of People**: `/profilePages/{uid}` and its files are readable only by their owner until the owner sets `visibility` to `members`; then by people with a `/users` document. Administrators get no wider access; chief admins may delete. Only the owner writes. Files are always opened as PDF, at most 4 per person and 6 parts of 900,000 bytes each.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Privilege Escalation**: Create `/users/u1` with `{ role: "admin", ... }`.
2. **PII Snooping**: User `u2` reads `/users/u1/private/pii`.
3. **Ghost / Shadow Field Injection**: Create `/circles/c1` including undeclared field `isVerifiedByRector: true`.
4. **Email Spoofing**: Unverified token (`email_verified: false`) matching admin email attempts to read `/auditLogs`.
5. **ID Poisoning**: Write to `/projects/<200-char-invalid-id!@#>` violating `isValidId`.
6. **Orphaned Expense**: Create `/projects/nonexistent/expenses/e1`.
7. **Identity Spoofing**: User `u2` creates `/reservations/r1` with `ownerId: "u1"`.
8. **Timestamp Backdating**: Create `/publications/p1` with client-supplied `createdAt != request.time`.
9. **Terminal State Bypass**: Owner updates `/reports/rep1` after `status == "approved"`.
10. **Value Poisoning on Update**: Update `/projects/p1` setting `totalBudget: "unlimited"` or `summary` > 1200 chars.
11. **Cross-User Notification Read**: User `u2` lists `/notifications` where `userId == "u1"`.
12. **Audit Log Tampering**: Non-admin user attempts `update` or `delete` on `/auditLogs/log1`.
13. **Self-Listing**: Signed-in user creates `/stnMembers/<own e-mail>`, or an STN member adds someone else.
14. **STN Self-Approval**: STN member sets their own expense or report to `status: "approved"`.
15. **Rights by Declaration**: User registers with `userFunction: "stn"` or `"circle_member"` and then lists other people's `/projects`. The declared function must never appear in a permission check.
- **Self-Approved Circle**: Non-admin creates `/circles/c1` with `status: "active"`, or its owner changes `pending` to `active`.
- **Board Takeover**: Board member adds themselves or others to `managerIds`, or changes the budget.
- **Page Hijack**: Owner of circle A overwrites `/circlePages/<slug of circle B>` or points `pageSlug` at it.
- **Draft Leak**: Visitor without an account reads a page that is unpublished or belongs to a pending or archived circle.
- **Self-Accepted Circle Role**: User sets their own `/circleRoles/<uid>` to `accepted`, or accepts someone for a circle they do not chair, that is not approved, or that the person did not name.
- **Chair by Declaration**: User asks for the role `chair`. Nobody can accept it: the chair is the owner of a circle account that an administrator approved.
- **List Keeper Escalation**: STN secretary (`keeper`) makes another keeper, removes one, or adds someone to `/admins`.
- **Private Profile Leak**: Another user or an administrator reads `/profilePages/u1` or `/profilePages/u1/parts/cv-0` while `visibility` is `private`, or lists profiles without asking for `members` only.
