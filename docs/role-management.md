# Role Management, Accounts & Settings

This document is the operational reference for the administrative role model, the
`/admin/users` panel, personal profile/account pages and the small `/admin/settings`
surface. It describes **what is enforced in code**, not an aspiration.

Source of truth:

| Concern | File |
| --- | --- |
| Role ids, labels, permission areas, route table | `src/lib/admin-roles.ts` |
| Main Owner designation | `src/lib/owner.ts` |
| Server session + permission guards | `src/lib/admin-auth.ts` |
| User listing, creation, role/suspension services | `src/lib/users.ts` |
| Better Auth session-creation ban hook | `src/lib/auth-guards.ts` |
| Better Auth configuration | `src/lib/auth.ts` |
| Request-level route authorization | `src/proxy.ts` |
| Whitelisted operational settings | `src/lib/settings.ts` |
| Admin UI | `src/app/admin/users`, `profile`, `account`, `settings` |
| Schema | `prisma/schema.prisma` |

---

## 1. Role hierarchy

From highest to lowest authority:

1. **Main Owner** — deployment-designated (`owner`); one protected account.
2. **Super Admin** (`super_admin`) — every administrative area except Main Owner operations.
3. **Institution Manager** (`institution_manager`) — content, academic and administration.
4. **Content Editor** (`content_editor`) / **Academic Manager** (`results_manager`) — one area each.
5. **Technical Support** (`technical_support`) — dashboard overview and media library only.
6. **Teacher** (`teacher`) — teacher portal only (`/teacher`); not an administrative account.
7. **Public user** (`user`) — no administration panel access.

`owner` is **not** a role that may be granted from the dashboard. It is derived from the
deployment designation described in section 4. In production, a stored `role = "owner"`
string that does not match the designation is treated as `super_admin` and can never perform
owner-only operations.

---

## 2. Permission matrix

Permission areas are defined in `src/lib/admin-roles.ts`:

| Role | content | academic | administration | manage | technical |
| --- | --- | --- | --- | --- | --- |
| `owner` | ✅ | ✅ | ✅ | ✅ | — |
| `super_admin` | ✅ | ✅ | ✅ | ✅ | — |
| `institution_manager` | ✅ | ✅ | ✅ | — | — |
| `content_editor` | ✅ | — | — | — | — |
| `results_manager` | — | ✅ | — | — | — |
| `technical_support` | — | — | — | — | ✅ |

Notes:

- `manage` is what unlocks `/admin/users` and `/admin/settings`.
- `technical` unlocks only `/admin` and `/admin/media`.
- The media library is shared by content, academic, management and technical roles, but the
  **Drive categories** each role may touch are narrower (`src/lib/drive/auth.ts`):
  - owner / super admin: all categories, connect/disconnect allowed.
  - institution manager: content + academic + administration categories.
  - content editor: notices, event posters, gallery, downloads.
  - academic manager: teacher and academic categories.
  - technical support: public-facing asset categories only — **no** teacher, academic,
    result or private institutional documents.

Every role may open `/admin/profile` and `/admin/account` for its own account.

---

## 3. Route matrix

Enforced by `canAccessAdminRoute()` in `src/proxy.ts` and re-checked by the admin layout
and each server action/page.

| Route | owner | super_admin | institution_manager | content_editor | results_manager | technical_support |
| --- | --- | --- | --- | --- | --- | --- |
| `/admin` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `/admin/notices`, `/admin/events`, `/admin/posts`, `/admin/donation`, `/admin/downloads` | ✅ | ✅ | ✅ | ✅ | — | — |
| `/admin/media` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `/admin/teachers`, `/admin/students`, `/admin/exams`, `/admin/results` | ✅ | ✅ | ✅ | — | ✅ | — |
| `/admin/administration` | ✅ | ✅ | ✅ | — | — | — |
| `/admin/users` | ✅ | ✅ | — | — | — | — |
| `/admin/settings` | ✅ | ✅ | — | — | — | — |
| `/admin/profile`, `/admin/account` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

Direct requests are rejected server-side even if a link is manually typed. Hiding a sidebar
item is only UX; the proxy and the server actions are the actual gate.

---

## 4. Main Owner designation & production bootstrap

Owner authority is bound to **one deployment configuration**, never to an editable role
string:

- `MAIN_OWNER_USER_ID` (preferred), or
- `MAIN_OWNER_EMAIL` (case-insensitive fallback).

If both are set, the user id wins. Behaviour:

- **Production:** if neither variable is configured, **no account** receives owner-only
  authority. A stored `role = "owner"` is downgraded to Super Admin.
- **Development/test:** when unconfigured, the seeded `role = "owner"` account is treated as
  the Main Owner so local work continues to function.

### Production bootstrap procedure

1. Create the real institution account (Better Auth user) through the approved provisioning
   path. Give it `super_admin` at most; do **not** rely on `role = "owner"`.
2. Set `MAIN_OWNER_USER_ID` to that user's `User.id` (or `MAIN_OWNER_EMAIL` to its verified
   email) in the production environment.
3. Restart the application. The designated account now receives owner-only authority.
4. Verify: open `/admin/users`; the account is labelled **মূল মালিক** and cannot be changed by
   anyone else.
5. Keep the values in the secret manager. Changing the designation moves owner authority; it
   never deletes the account.

The first user is **not** auto-promoted. Development seeds are for local use only and must
not be treated as production credentials.

---

## 5. Protected operations & invariants

All of the following are enforced server-side (`src/lib/users.ts`, `src/lib/admin-auth.ts`):

1. **Role strings are whitelisted.** Only `super_admin`, `institution_manager`,
   `content_editor`, `results_manager` and `technical_support` can be assigned. `owner`,
   `teacher` and `user` are validated separately; arbitrary strings are rejected.
2. **The Main Owner is untouchable through the panel.** No role change, suspension, session
   revocation or removal. Only a deployment configuration change or direct database
   intervention can alter it.
3. **Super Admin limits.**
   - cannot modify the Main Owner;
   - cannot modify another Super Admin;
   - cannot create or appoint a Super Admin.
4. **Only the Main Owner may appoint or change a Super Admin.**
5. **No self-management.** An actor cannot change their own role, suspend themselves or revoke
   their own sessions through this panel.
6. **Role changes revoke sessions.** Changing a role deletes every session for the target so
   the new permissions take effect immediately.
7. **Suspension revokes sessions.** Suspending sets `banned`, `banReason`, `banExpires` and
   deletes sessions. `databaseHooks.session.create.before` blocks new sessions for banned
   accounts through *any* Better Auth sign-in endpoint.
8. **Removing admin access does not delete the account.** The removal option sets the account
   to `user`, or back to `teacher` when a teacher profile is linked. Data, sessions and the
   login identity remain.
9. **Statistics and lists are administrative-only.** `/admin/users` queries only
   `ADMIN_ROLE_IDS`; `teacher` and `user` accounts never appear in the list or counts.
10. **All actions re-check authorization.** Server actions call `requirePermission("manage")`
    and then `canManageTarget`/`canAssignRole`. A crafted POST cannot bypass the UI.

---

## 6. Account creation

`/admin/users` → **নতুন প্রশাসনিক ব্যবহারকারী**

- Name, email, username, initial password (12–128 characters) and role.
- Email and username are unique (case-insensitive username check).
- The password is hashed by Better Auth; it is never stored or shown in plain text.
- `mustChangePassword` is set to `true`, so the first login is redirected to
  `/admin/account?first=1` until the password is changed.
- Only roles permitted for the actor are offered: only the Main Owner may create a Super
  Admin.
- If account linking fails after the user row is created, the half-created account is
  deleted.

---

## 7. Profile, email and password rules

### `/admin/profile` (editable)

- Name, username, mobile number.
- Uniqueness is checked server-side.
- Client input is validated with Zod (name 2–80 characters, username 3–30 alphanumeric
  characters/underscores, mobile optional but format-checked).

### Email (read-only)

- `user.changeEmail.enabled` is `false` in `src/lib/auth.ts`.
- The profile action's schema does not include `email`; an extra `email` field in a crafted
  request is ignored.
- Email changes therefore require a deliberate deployment/administrative procedure, not the
  dashboard.

### `/admin/account`

- Read-only email and account status.
- Active session list; individual sessions can be revoked, or all *other* sessions at once.
- Secure logout.
- Password change with the current password; other sessions are revoked.
- Password-reset OTP can be requested from the account page and entered there. The flow uses
  the existing Better Auth + Resend `emailOTP` reset; `revokeSessionsOnPasswordReset` is
  enabled, so a successful reset signs out every session and returns the user to `/login`
  with a success notice.
- No screen ever displays an existing password.

---

## 8. Settings scope

`/admin/settings` is restricted to `manage` (Main Owner / Super Admin). It contains only two
whitelisted operational values (`src/lib/settings.ts`, `SiteSetting` table):

| Key | UI label | Rule | Used by |
| --- | --- | --- | --- |
| `content.noticesPerPage` | নোটিশ প্রতি পৃষ্ঠায় | 1–50 | public `/notices` pagination |
| `admin.dashboardActivityLimit` | ড্যাশবোর্ড কার্যক্রমের সীমা | 1–20 | dashboard recent-activity query |

The page also shows read-only integration status (database, auth, Resend, Google Drive,
ImageKit) as booleans. It never displays secrets, tokens or environment values.

**Explicitly excluded** from settings: homepage and About institutional content, contact
details, authentication secrets, OAuth tokens, API keys, and any raw environment value.
If the `SiteSetting` table has not been migrated yet, the public site keeps using the
built-in defaults.

---

## 9. Teacher rules

- Teacher-only accounts use `role = "teacher"` and can only reach `/teacher`.
- They are excluded from `/admin/users` lists and statistics.
- A teacher who is also an administrator keeps their teacher profile; removing the
  administrative role restores `teacher` instead of deleting the account.
- Teacher media access is limited to `TeacherProfile.allowedCategories`; teacher accounts
  never receive institutional categories (notices, administration, events, shared gallery).
- Teacher profile data and the login account are separate concerns. Deleting a teacher
  profile must not silently delete the Better Auth account (see pending decision in
  section 11).

---

## 10. Database / migration note

This work adds two additive schema elements:

- `User.mustChangePassword BOOLEAN NOT NULL DEFAULT false`
- `SiteSetting` table (`key`, `value`, `updatedById`, `updatedAt`)

The SQL is checked in at
`prisma/migrations/20261212100000_admin_management/migration.sql`. It is additive: no
existing table, column or row is dropped or rewritten.

Do not run `prisma migrate deploy`, `prisma db push`, seeds or destructive commands as part
of a code review. Applying the migration is a separate, explicitly approved deployment step.
The `mustChangePassword` column is read by Better Auth user queries, so the migration must be
applied **before** deploying this code. Until then, `SiteSetting` reads fall back to defaults,
but the admin account flow itself expects the new column.

---

## 11. Verification checklist per role

Run after deployment (and after the migration is approved/applied):

### Main Owner

- [ ] `MAIN_OWNER_USER_ID` or `MAIN_OWNER_EMAIL` is set in production; the correct account is
      labelled **মূল মালিক**.
- [ ] Can create an account for every assignable role.
- [ ] Can appoint and later change a Super Admin.
- [ ] Cannot change their own role, suspend themselves, or revoke their own sessions.
- [ ] Their account cannot be modified by a Super Admin.
- [ ] Can open `/admin/settings` and save both values.

### Super Admin

- [ ] Can manage Institution Manager, Content Editor, Academic Manager and Technical Support.
- [ ] Cannot manage the Main Owner.
- [ ] Cannot manage another Super Admin.
- [ ] Cannot create or appoint a Super Admin.
- [ ] Can open `/admin/settings`; cannot assign `owner`.
- [ ] Role change / suspension immediately revokes the target's sessions.

### Institution Manager

- [ ] Can reach content, academic and administration areas.
- [ ] Cannot open `/admin/users` or `/admin/settings`.
- [ ] Cannot perform user management by crafting a direct action request.

### Content Editor

- [ ] Content routes and media categories work.
- [ ] Academic, administration, users and settings routes are redirected.

### Academic Manager (`results_manager`)

- [ ] Teacher/academic routes work.
- [ ] Content, administration, users and settings routes are redirected.

### Technical Support

- [ ] `/admin` and `/admin/media` work.
- [ ] No access to notices, teachers, results, users or settings.
- [ ] Media access excludes teacher, academic, result and private institutional documents.

### Teacher

- [ ] Teacher portal works; `/admin/*` is refused.
- [ ] Account is absent from `/admin/users` and its statistics.
- [ ] Allowed categories are enforced server-side.

### Profile / account (any role)

- [ ] Name, username and mobile updates persist and are validated.
- [ ] A crafted `email` field is ignored; no email change occurs.
- [ ] Password change requires the current password and revokes other sessions.
- [ ] OTP reset request sends one email and the reset revokes all sessions.
- [ ] Revoking another session removes it from the list; the current session cannot be
      revoked from the list (use logout).

---

## 12. Decisions still needing Owner approval

These were implemented conservatively and should be confirmed before production use:

1. **New roles.** `institution_manager` and `technical_support` were added with the scopes in
   section 2. If the institution does not need them, they can remain unused; they are not
   auto-assigned.
2. **Owner designation mechanism.** Environment-based (`MAIN_OWNER_USER_ID` /
   `MAIN_OWNER_EMAIL`) instead of a new database singleton. This keeps owner authority out of
   reach of a role edit. Confirm the production account identity.
3. **Settings keys.** Only `content.noticesPerPage` and
   `admin.dashboardActivityLimit` are editable. Additional settings require explicit
   approval and a documented consumer.
4. **Teacher account separation.** This phase does not split teacher-profile deletion from
   account deletion; the existing teacher module is unchanged. If separation is required,
   it needs its own reviewed change.
5. **Teacher `allowedCategories`.** The schema field exists and is read, but the current
   admin teacher flow still does not create teacher profiles. Wiring that is a separate
   teacher-module task.
