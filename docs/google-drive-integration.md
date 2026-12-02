# Google Drive Integration — Inspection Report & Implementation Notes

> **Signing in?** Credentials, login walkthroughs, how to obtain each key and troubleshooting live in
> [`docs/credentials-and-login.md`](./credentials-and-login.md). Quick lookup: `npm run credentials`.

## 1. What the existing project actually contains

Inspected on the current working tree (`main`, with existing uncommitted work).

| Area | Finding |
| --- | --- |
| Framework | Next.js **16.4.3**, React **19.3.0**, TypeScript strict, Tailwind CSS 4 |
| Auth | Shared-secret admin login (`ghdm-admin` + `ghdm-role` HttpOnly cookies), role table in `src/lib/admin-roles.ts`, proxy gate in `src/proxy.ts` |
| Database | Prisma + PostgreSQL models for institutional Drive credentials, folder registry, file metadata, and audit entries. A file-backed fallback remains only for local builds where `DATABASE_URL` is absent |
| Existing uploads | The integration already used institutional OAuth and upload routes; the audit found file-backed persistence and needed to separate this storage from `.data/madrasa-content.json` |
| Teacher portal | Signed teacher sessions remain separate from Google OAuth |
| File storage | File bytes remain in the institutional Google Drive; PostgreSQL stores references and metadata |
| Admin UI | `/admin` dashboard, notices, events, posts, donation. Sidebar and role permissions already exist |

### Consequences for the requested design

1. The original implementation was file-backed, not PostgreSQL-backed. Prisma models now persist
   the single institutional connection and its folder/file/audit records. Set `DATABASE_URL`
   for production and run `npm run db:migrate`.
2. Teacher scoping could not reuse an existing account table. Teacher identities are provisioned
   through `TEACHER_ACCOUNTS` with a signed, expiring session. Each teacher has **explicit
   category grants**, and the server clamps those grants to a safe allow-list.
3. No Google OAuth credentials exist in this environment. The integration therefore reports
   `configured: false` and **never fakes a successful upload** until real credentials are set.

## 2. OAuth configuration (required before connecting)

### Google Cloud Console

1. Create/select a project.
2. Enable **Google Drive API**.
3. Configure the OAuth consent screen. Add scopes:
   - `openid`
   - `email`
   - `profile`
   - `https://www.googleapis.com/auth/drive.file`
4. Create an **OAuth client ID → Web application**.
5. Add the exact redirect URI:
   - Local: `http://localhost:3000/api/drive/oauth/callback`
   - Production: `https://your-domain.example/api/drive/oauth/callback`
6. Copy the client ID and client secret into server-only environment variables.

`drive.file` is deliberately the only Drive scope. It lets the site create and manage the files it
creates (including the Madrasa folder tree) without granting access to the rest of the account's
Drive. Storage quota is attempted with `about.get` and hidden gracefully if Google does not expose
it for this scope.

### Environment variables

See `.env.example` for the complete block. Required:

```dotenv
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_DRIVE_REDIRECT_URI=https://your-domain.example/api/drive/oauth/callback
DRIVE_TOKEN_ENCRYPTION_KEY=<32 random bytes, base64>
DATABASE_URL=postgresql://user:password@host:5432/madrasa
```

Generate the encryption key once and keep it stable:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Optional:

```dotenv
GOOGLE_REFRESH_TOKEN=<one-time institutional refresh token>
GOOGLE_DRIVE_ROOT_FOLDER_ID=<existing institutional root folder id>
GOOGLE_DRIVE_ACCOUNT_EMAIL=madrasa.storage@gmail.com
DRIVE_ROOT_FOLDER_NAME=Ghuradumbur Madrasa
DRIVE_MAX_UPLOAD_MB=20
TEACHER_COOKIE_SECRET=<random secret>
TEACHER_ACCOUNTS=[{"id":"teacher-1","name":"Teacher Name","accessCode":"long-code","allowedCategories":["teachers.profiles","academic.syllabus"]}]
```

`GOOGLE_CLIENT_SECRET`, the refresh token, the access token and the encryption key are **never**
sent to a client component, cookie, JSON response, or URL.

## 3. API integration

Implemented with server-side `fetch`; no `googleapis` dependency.

| Function | Google API |
| --- | --- |
| Authorization | `accounts.google.com/o/oauth2/v2/auth` with `access_type=offline`, `prompt=consent`, PKCE S256 |
| Code exchange / refresh | `oauth2.googleapis.com/token` |
| Account identity | `oauth2.googleapis.com/.../userinfo` |
| Connect / disconnect | token endpoint + `oauth2.googleapis.com/revoke` |
| Folder lookup/create | `drive/v3/files` (query by name + parent) |
| Upload | `upload/drive/v3/files?uploadType=multipart` |
| Replace | `upload/drive/v3/files/{id}?uploadType=media` (PATCH) + metadata PATCH |
| Metadata | `drive/v3/files/{id}` |
| Share / unshare | `drive/v3/files/{id}/permissions` |
| Delete | `drive/v3/files/{id}` |
| Storage | `drive/v3/about?fields=storageQuota` |
| Public preview/download | Direct public Drive image, preview, or download URL; no OAuth proxy |
| Private preview/download | `drive/v3/files/{id}?alt=media` through the authenticated route |

### Folder tree

The service creates and stores the ID of every folder. Before creating anything it:

1. Reuses the stored folder ID if the folder still exists and is not trashed.
2. Otherwise searches by exact name + parent ID.
3. Only creates a folder when both checks fail.
4. Serializes all folder work through an in-process lock, so concurrent uploads cannot race into
   duplicate `Teachers/Profiles` or `Academic/Syllabus` folders.

```
Madrasa/
├── Teachers/
│   ├── Profiles/
│   └── Documents/
├── Notices/
├── Academic/
│   ├── Syllabus/
│   ├── Class-Routines/
│   └── Exam-Routines/
├── Results/
├── Events/
│   └── Posters/
├── Gallery/
├── Downloads/
└── Administration/
```

## 4. Metadata model (no file contents duplicated)

Stored per file in the Prisma `DriveFile` model when `DATABASE_URL` is configured, or in
`.data/drive-store.json` for the local file-backed fallback:

`id`, `driveFileId`, `name`, `title`, `mimeType`, `size`, `category`, `folderId`, `ownerId`,
`ownerName`, `ownerKind`, `visibility`, `publicationStatus`, `sharingUrl`, `webContentLink`,
`thumbnailLink`, `publicPermissionId`, `uploadedAt`, `updatedAt`, `deletedAt`.

Connection record: encrypted refresh/access tokens, expiry, scopes, account email/name, status,
last error. Folder registry: root ID + per-category/per-path IDs. Audit log: connect, disconnect,
upload, replace, delete, publish, unpublish with actor, outcome, file reference, timestamp.

## 5. Security model

- Every Drive call runs server-side in a route handler/server component.
- OAuth uses a one-time HttpOnly state cookie, PKCE S256, and a strict redirect URI.
- Tokens are encrypted with AES-256-GCM at rest; only the server can decrypt them.
- Expired access tokens refresh automatically; `invalid_grant` marks the connection as needing
  reconnection instead of silently failing.
- Every mutation requires a valid admin or teacher session **and** a same-origin request.
- Admin roles are category-scoped: super admin (all), content editor (notices/events/gallery/
  downloads), results manager (teachers/academic/results).
- Teachers are scoped to `TEACHER_ACCOUNTS` category grants, can only see/manage their own files,
  and can never publish or connect Drive.
- Upload validation: extension → MIME consistency, category allow-list, magic-byte signature,
  non-empty file, configured size cap (default 20 MB).
- Delete/replace verify the Drive file still exists, is not trashed, is inside the managed folder,
  and that Google reports `canDelete`/ownership where available.
- Publishing creates (or normalizes) an `anyone/reader` permission with
  `allowFileDiscovery=false`. Unpublishing removes public permissions before clearing the published
  state. Publishing a notice similarly grants access only to its non-private attachment; that
  permission is removed when no published/scheduled notice still uses the file.
- Public previews use the database record and public Drive URL directly. PDFs use Drive's
  `/preview` interface; images use Drive's image delivery URL; other documents open in Drive.
  `/api/drive/files/:id/content` redirects public records without obtaining OAuth tokens. Private
  records continue through the server-authorized proxy and require an admin/teacher session.
- Public pages only expose records explicitly marked public and published, or non-private notice
  attachments belonging to published notices. Private records are not made public during reconnect
  reconciliation.
- On a successful OAuth reconnection, explicit public records and published/scheduled notice
  attachments are synchronized with reader-only Drive permissions and their public URLs are
  refreshed. This restores records created before direct public Drive previews were used.
- Audit entries record uploads, replacements, deletions, publish/unpublish, connection changes
  and failures. Tokens and raw Google errors are never written to audit details or returned to
  clients.
- The store is atomic (temp file + rename) with a single mutation queue to prevent lost updates.

## 6. Current limitations / what still requires real credentials

- Google OAuth cannot be exercised without configured client credentials and a Google account.
  The connection card shows missing variable names instead of pretending to connect.
- PostgreSQL is supported for multi-instance/serverless deployment. The JSON file-backed fallback
  is local-development-only and requires a single app instance.
- Teacher accounts are environment-provisioned until a database-backed account model exists.
- Google Docs/Sheets are not accepted (the integration stores uploaded binaries). Office and PDF
  files are supported; PDFs use Drive Preview, JPG/JPEG/PNG/WebP/GIF use image previews, and other
  formats offer a Drive open/download option.
- Storage quota visibility depends on the `drive.file` scope; it is shown only when Google returns it.

## 7. Implementation phases (completed in this change)

1. **Inspection and contract** — confirmed no DB/upload layer; defined category and metadata types.
2. **Core layer** — config, token crypto, Drive REST client, atomic metadata store, audit log.
3. **Folder management** — registry, existence checks, search-before-create, concurrency lock.
4. **OAuth** — start/callback routes, state cookie, PKCE, encrypted token persistence, disconnect.
5. **File services** — upload, metadata, replace, delete, publish/unpublish, content proxy.
6. **Authorization** — admin category scopes, teacher grants, ownership checks, publish/connect gates.
7. **Admin UI** — `/admin/media` inside the Media Library, sidebar entry, connect/status/storage,
   upload, search, category/status filters, preview, copy link, replace, delete, dates/sizes/types.
8. **Teacher UI** — `/teacher` and `/teacher/login` with scoped uploads and own-file visibility.
9. **Public sharing** — `/downloads` lists only approved public records with view/download links.
10. **Verification** — TypeScript check and production build (see below).

## 8. Verification performed

```bash
npx tsc --noEmit
npm run lint
npm run build
```

Verified in this environment:

- `npx tsc --noEmit` — no errors.
- `npm run lint` — exits successfully with no warnings.
- `npm run build` — production build completes and lists `/admin/media`, `/teacher`,
  `/teacher/login`, `/downloads` and all `/api/drive/*` routes as dynamic. The first build
  invocation stops with Next.js' security-advisory upgrade reminder for 16.4.3; retrying the
  same command completes the build. Upgrade Next.js when convenient.
- Runtime smoke tests against `next start`:
  - `/admin/media` renders with the super-admin cookie and shows the OAuth configuration warning.
  - `/teacher` redirects to `/teacher/login`; the login page shows the missing
    `TEACHER_ACCOUNTS` setup state.
  - `/downloads` returns 200.
  - Upload without a session → `401 AUTH_REQUIRED`.
  - Upload with a valid session but no credentials → `503 DRIVE_NOT_CONFIGURED` (no fake success).
  - Upload with a mismatched `Origin` → `403 CSRF_ORIGIN_MISMATCH`.

Not verified (requires credentials): live OAuth consent, live Drive upload, live sharing
permission, live delete. These paths return explicit configuration/connection errors until the
environment variables and Google Cloud setup above are completed.

After deploying the public-preview change, reconnect Google Drive once as a super admin. Existing
records explicitly marked public and active notice attachments are synchronized during that
connection; private records are not changed. No Prisma migration or additional environment
variables are required.
