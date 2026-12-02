# Madrasa Website Project Audit

Audit scope: the checked-out source and current working tree on 2026-11-27. The working tree already contained extensive user changes before this audit; those changes were preserved. “Verified” below means verified from source or by the stated local command, not tested against a live database or external Google account.

## A. Completed

- [x] Inspected the Next.js App Router structure, admin/public layouts, data modules, server actions, API routes, Prisma schema, auth/role checks, Drive integration, scripts, and available validation commands.
- [x] Confirmed Prisma schema validity with `pnpm exec prisma validate`.
- [x] Confirmed TypeScript with `pnpm exec tsc --noEmit`.
- [x] Fixed three lint errors caused by calling `Date.now()` during React render. The shared `isDateWithinDays` helper also avoids marking future timestamps as new.
- [x] Changed Google Drive audit ownership display to use the signed-in administrator's name instead of a hardcoded dashboard demo user.
- [x] Added stable create-request IDs, pending/error UI, and friendly preflight/race handling for teacher email conflicts; the `User.email` unique constraint remains intact.
- [x] Confirmed `pnpm lint` passes after those fixes.
- [~] Ran `pnpm build`: compilation, TypeScript, and static page generation succeeded, but Next.js stopped the build with a `SecurityFatalError` requiring a security upgrade. The app is not cleared for production until the upgrade and a fresh build.

## B. Partially Completed

- [~] **Teachers and subjects:** `Teacher` and `Subject` records have Prisma-backed admin and public reads, create/update/delete actions, filters, and public visibility checks. Create retries now use a stable form ID and email-account conflicts are handled inline. New public profile photos use ImageKit; existing Drive-backed photos remain supported. No create/edit CRUD or live upload write test was run.
- [~] **Media providers:** public image categories use ImageKit with database-backed metadata and authenticated upload/delete routes; Drive remains for documents and institutional/private files. Live provider upload, OAuth, replacement, and public delivery were not exercised.
- [~] **Events, posts, albums, donations:** admin actions and public pages share `src/lib/content-store.ts`, which writes a local `.data/madrasa-content.json` file and initializes it from static seed data. This is not PostgreSQL and is unsuitable as a multi-instance/serverless source of truth.
- [~] **Notices:** the admin list and CRUD operate on a process-memory mock store. Public notice pages use Google Drive records when present but fall back to static notice data. Admin edits do not persist or propagate to the public site.
- [~] **Public downloads/results:** published Drive documents are retrieved dynamically, but downloads include hardcoded “uploading soon” catalogue entries and results are document links rather than a structured results system. No privacy review of uploaded result documents was possible.

## C. Incomplete / Pending

- [ ] Design and implement reviewed, additive PostgreSQL models and migrations for the supported CMS modules; do not apply migrations to production without review, backup, and approval.
- [ ] Replace runtime mock/local-file stores for notices, events, gallery, posts, and donation with persistent database operations; provide real empty states and error states.
- [ ] Implement event photo management: multiple uploads, captions/alt text, ordering, association to an event/album, deletion/replacement, and a public responsive gallery backed by persisted records.
- [ ] Add persistent enquiries and a public enquiry form, then admin review/search/status actions.
- [ ] Implement the required structured examination/results workflow only after grading rules, publication approvals, and student-data boundaries are confirmed.
- [ ] Build working admin pages for currently disabled destinations (downloads, students, exams, results, routines, users/roles, settings) or keep them clearly unavailable.
- [ ] Implement category management/assignment where needed; current Drive categories are code-defined, not admin-managed.
- [ ] Add a notification/activity data model and UI only when backed by actual events; the dashboard activity feed is presently illustrative mock content.
- [ ] Replace static institutional/homepage content with supported, admin-managed settings only after official content is provided.
- [ ] Add automated tests and run browser/accessibility, role-permission, CRUD, and upload tests.
- [ ] Perform live-database migration status/backup checks and production smoke tests with administrator approval and configured credentials.

## D. Database Integration Status

| Module | Admin UI | API / server logic | PostgreSQL | Public display | Status |
|---|---|---|---|---|---|
| Notices | Present; mock service | In-memory service; no persistent API | No notice model | Static notices, with Drive document fallback | **Incomplete**; admin changes are not durable or shared |
| Events | Single-record editor; no photo manager | Server action writes local JSON | No event model | Local JSON plus seeded/static content | **Partial**; not DB-backed; no complete CRUD/gallery workflow |
| Gallery | Posts/gallery editor and public gallery | Local JSON/static photo data | No album/photo model | Static and local JSON albums | **Incomplete**; no event-linked upload manager |
| Teachers/staff | Admin list, editor, filters, delete; pending/error state | Permission-checked server actions; ImageKit direct profile-image upload | `Teacher`, `Subject`, `TeacherSubject`, `ImageKitAsset` | Published active teacher query; ImageKit URLs are public | **Partially integrated**; migration and live upload tests pending |
| Downloads/media | Drive media library plus ImageKit public-image panel; sidebar download destination disabled | `/api/drive/*`, `/api/imagekit/*`, and provider services | `DriveFile`, `ImageKitAsset`, folder, connection, audit | Published Drive documents; public images use ImageKit | **Partial**; migration and external integrations not tested |
| Results/exams/students | Results/exam/student menu items disabled | No structured results CRUD | No student/exam/result models | Published Drive files only | **Incomplete**; document publication is not a student-results system |
| Categories | Drive category filters/select | Static category definitions | No category CRUD/assignment models | Category labels on published files | **Partial**; no editable/reorderable CMS categories |
| Enquiries/contact | Contact information only; no enquiry inbox | No enquiry submission endpoint identified | No enquiry model | Static contact details | **Incomplete** |
| Donation | Admin editor | Server action reads/writes local JSON | No donation/settings model | Reads the same local JSON | **Partial**; not durable across deployments/instances |
| Settings | Sidebar item disabled | No settings route identified | No settings model | Static institutional data | **Incomplete** |
| Notifications/activity | No notification center identified | Dashboard uses static activity entries | No notification/activity model | Admin-only mock feed | **Not implemented** |

Database connectivity and CRUD were not tested: this audit did not run database writes, migrations, resets, or destructive operations.

## E. Mock Data Cleanup Status

- **Mock files found:** `src/lib/mock-data/academic.mock.ts`, `dashboard.mock.ts`, `events.mock.ts`, `index.ts`, `notice-meta.ts`, `notice-service.ts`, `notices.mock.ts`, `results.mock.ts`, `teachers.mock.ts`, and `types.ts`.
- **Runtime dependencies confirmed:** dashboard statistics/activity and admin draft count; notice admin list and client CRUD; Drive admin actor display previously read the mock dashboard user (removed in this audit).
- **Other static runtime content:** `src/data/madrasa.ts`, `src/data/events/events.ts`, `src/data/gallery/gallery.ts`, and related data modules supply public content and local content-store seeds.
- **Runtime mock dependencies removed:** only the Drive audit display name now comes from the authenticated admin session. No mock directories or fixtures were deleted.
- **Mock files retained:** all files remain because notices, dashboard metrics, event fixtures, and academic fixtures are still consumed by runtime UI. Deleting them now would break functionality or conceal missing integrations.
- [ ] Remove runtime mock data only after each corresponding database flow and empty-database state has been tested.

## F. Gallery and Upload System

- **Storage providers:** ImageKit is used for explicitly public image categories; Google Drive remains for documents and institutional/private files. PostgreSQL stores ImageKit asset metadata and Drive metadata/audit/connection information.
- **Verified in code:** Drive API routes authenticate actors, enforce category and ownership rules, validate uploads (including extension/MIME/signature and size), and expose published documents. ImageKit upload authorization, metadata verification, and ownership checks are implemented for public image categories.
- **Not implemented:** no event-photo upload section, album/photo metadata relationship, multi-image event upload, caption/alt-text editor, ordering, or persisted event-gallery join.
- **Public rendering:** event gallery photos currently come from seeded/static/local content, not PostgreSQL-linked Drive metadata.
- **Testing:** no real upload, replacement, invalid-file, permission, or public-delivery test was performed; ImageKit credentials and an authorized test account are required.

## G. UI/UX Improvements

- [x] Corrected the “new” badge date calculation and lint failures on public document/notice views.
- [~] Admin shell, role-filtered sidebar, teacher forms/tables, and Drive media library exist.
- [~] The sidebar explicitly disables unsupported destinations rather than linking to blank pages. The dashboard still displays mock counts/activity, and its notice draft badge comes from seed data.
- [ ] Category chips in the media library are filters, not category CRUD or persistent multi-category assignment. No category ordering workflow was found.
- [ ] Add usable empty/error/success states to DB-backed admin flows after the data model and API contracts exist.
- [ ] Validate responsive behavior and keyboard interaction in a browser; no browser test was run.

## H. Security Findings

- [x] Auth is Better Auth-backed, self-sign-up is disabled, password length limits and rate limiting are configured, and the proxy/layout/server actions check roles and permissions.
- [x] Drive mutations require an authenticated actor and same-origin checks; file validation and category/ownership checks are server-side.
- [!] **Results privacy:** results are currently publishable Drive files. No field-level/student-level redaction or approved-public-content check exists in this flow; do not publish student records until the institution approves what may be disclosed and the publication workflow enforces it.
- [!] **Unavailable security verification:** no live unauthorized/role-boundary test, upload test, dependency/security scan, or production configuration review was run.
- [!] `.env.example` contains development seed-account defaults. Replace all seed credentials and configure production-only secrets before deployment; this audit did not read or disclose `.env`.
- [ ] Review password-reset email configuration, rate-limit behavior, session revocation, OAuth origin/redirect configuration, file access policies, and production error responses against deployment settings.

## I. Testing Results

- `pnpm exec tsc --noEmit` — **PASS**.
- `pnpm lint` — **PASS** after fixing three render-time `Date.now()` errors.
- `pnpm exec prisma validate` — **PASS**. Prisma reports the `package.json#prisma` configuration is deprecated and should move to a Prisma config file before Prisma 7.
- `pnpm build` — **BLOCKED** after compilation, TypeScript, and page generation succeeded. Next.js 16.4.3 stopped finalization with `SecurityFatalError` and requires the prescribed security upgrade. **Upgrade and rerun build before release.**
- Automated tests — no test script/framework is configured in `package.json`.
- Database migrations/connectivity, CRUD, auth flows, browser behavior, and Drive uploads — **NOT RUN**.
- Read-only teacher duplicate inspection — **PASS**; one group of 3 matching records. Same contact email and subject; only the oldest row is linked to one user and one credential account. No sessions, teacher profiles, photo keys, or owned Drive files were found. No records were modified.
- Teacher duplicate-submit behavior — **source/type/lint/build compilation verified**, but no create/retry test was run against the database to avoid writing to a database that may contain production data.

## J. Remaining Deployment Tasks

- [ ] Apply the Next.js security upgrade, review the dependency/lockfile changes, rerun lint/typecheck/build, and smoke-test critical routes.
- [ ] Set and verify production `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_SITE_URL`, Drive OAuth/client/redirect settings, Drive token encryption key, and email delivery settings in the deployment platform.
- [ ] Configure ImageKit production keys and endpoint, review the additive migration, and test public image delivery with a dedicated production-safe test image.
- [ ] Replace development seed identities/passwords with approved credentials; do not commit secrets.
- [ ] Review additive migration SQL, verify backups/restore, confirm target database, then apply migrations only with explicit production approval.
- [ ] Complete Google Drive OAuth, folder permissions, upload/replacement/public-delivery tests, and disaster-recovery checks.
- [ ] Implement DB-backed CMS modules and test empty database behavior before final fixture cleanup.
- [ ] Confirm official institutional content and results-publication/privacy approval.
- [ ] Configure production domain, HTTPS, trusted origins, monitoring, backups, and error reporting; run final admin/public smoke tests.

## K. Teacher Duplicate Incident

- **Root cause:** the new-teacher action performed one `Teacher.upsert` per request, but used a constant missing ID (`"__new__"`). Because created rows received generated IDs, resubmitting the same form inserted another row. The UI had no pending state or disabled submit button. Teacher rows were saved before Better Auth attempted to create a `User`; a repeated account creation then failed on the intentionally unique `User.email`, leaving the preceding teacher row behind.
- **Not implicated by source inspection:** no duplicate event handler, teacher API route, explicit retry loop, or `useEffect` submission was found. React Strict Mode alone does not explain the observed behavior.
- **Database inspection (read-only):** exactly 3 rows formed one duplicate group with the same name/designation, same single contact email, and one shared subject. The oldest row is the only one linked to a `User` and its credential `Account`. Each row has one subject link. There are no sessions, `TeacherProfile` rows, photo references, or Drive files owned by that linked teacher account.
- **Fix:** each create form now receives a server-generated UUID and the action uses it as the `Teacher` primary key, making retries of that form update the same row. The submit button disables and shows pending state. User email is checked before writes when creating an auth account, and a concurrent Prisma email uniqueness error returns a friendly inline message. Empty contact email remains `null`; no schema constraint was removed.
- **Safe cleanup recommendation:** do not delete automatically. Verify the canonical teacher identity with the administrator and retain the oldest row linked to the existing auth account. Compare the remaining fields, preserve any legitimate differences, retain its account relationship, and confirm the shared subject before removing duplicate subject links/rows in a reviewed transaction with a backup. This audit performed no database writes.
