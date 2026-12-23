# Security Specification & Dirty Dozen Payloads

## Data Invariants
1. All Firestore paths default to deny (`allow read, write: if false`).
2. Only verified Firebase Admin users (bootstrap owner email verified, or listed in `/admins/{uid}`) may write to `/schools`, `/studyMaterials`, `/publicAdmissions`, or `/workspaceSections`.
3. Non-admin users cannot self-elevate by writing to `/admins/{uid}`.
4. `/studyMaterials` `read` / `list` is restricted strictly to `resource.data.isPublic == true || isAdmin()`, preventing scraping of non-public drafts.
5. Every `create` and `update` call enforces strict field allowlists (`hasAll` + `hasOnly`), size limits on strings/arrays, ID regex `^[a-zA-Z0-9_\-]+$`, immutable `createdAt`/`ownerUid`, and server-enforced `request.time` timestamps.

## Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated write to `/schools/br-evil`
2. Unverified email write to `/schools/br-unverified`
3. Privilege escalation: non-admin writing `/admins/{ownUid}` with `role: 'super_admin'`
4. Shadow field injection on `/schools/br-1` adding ghost key `isBypassed: true`
5. Identity spoofing: creating `/studyMaterials/mat-1` with `ownerUid` set to another UID
6. Oversized string DoS (>128 chars ID or >25KB content) on `/studyMaterials/mat-dos`
7. Reading private study material (`isPublic == false`) without admin privileges
8. Reading `/publicAdmissions` (guardian names / admissions) without admin privileges
9. Overwriting immutable `createdAt` or `ownerUid` during update on `/schools/br-1`
10. Spoofed timestamp (`createdAt` != `request.time`) on document create
11. Status shortcutting / invalid enum (`status: 'hacked'`) on `/publicAdmissions/adm-1`
12. Reading `/workspaceSections/students` as non-admin user
