# Credentials & Login Guide

Everything you need to sign in to the admin dashboard and the teacher portal, and how to
obtain/generate each key in `.env`.

> **One rule:** `.env` holds the real values and is git-ignored. Never commit it, never paste it
> into chat or a ticket, and never put these values in a `NEXT_PUBLIC_*` variable (those ship to the
> browser).

> **Status (December 2026):** Administrator sign-in uses Better Auth email/username + password
> sessions, and roles are managed in `/admin/users`. See
> [`role-management.md`](./role-management.md) for the current role model, owner bootstrap and
> account rules. Parts of this guide that describe `ADMIN_SECRET`, `ADMIN_EDITOR_SECRET`,
> `ADMIN_RESULTS_SECRET` or `TEACHER_ACCOUNTS` are historical and no longer control admin access.

---

## 0. The short version

| You want to… | Open | Credential | Where it comes from |
| --- | --- | --- | --- |
| Admin dashboard | `http://localhost:3000/login` | role + secret | `ADMIN_SECRET` / `ADMIN_EDITOR_SECRET` / `ADMIN_RESULTS_SECRET` in `.env` |
| Teacher portal | `http://localhost:3000/teacher/login` | access code | `accessCode` inside `TEACHER_ACCOUNTS` in `.env` |
| Media library (Drive) | `http://localhost:3000/admin/media` | admin session | needs `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` first |
| Show all of the above on screen | terminal | — | `npm run credentials` |

Print the current values any time:

```bash
npm run credentials             # masked
npm run credentials -- --show   # full values
```

The script reads `.env`; it contains no secrets itself.

---

## 1. Where the credentials live

All runtime secrets are in **one file**: `.env` in the project root.

```text
madrasa-website/
├── .env            ← real values (git-ignored, edit this)
├── .env.example    ← template with every key + comments (safe to commit)
└── .data/
    └── drive-store.json   ← encrypted Drive tokens + file metadata (git-ignored)
```

Open it with any of these:

```powershell
notepad .env                  # simplest
code .env                     # VS Code
Get-Content .env              # print in PowerShell
Select-String -Path .env -Pattern 'ADMIN_SECRET|TEACHER_ACCOUNTS'
```

**After editing `.env`, restart `npm run dev`.** Next.js reads the file once at boot; a running
server keeps the old values.

### Do I also need OS environment variables?

No, not for local development. Next.js loads `.env` automatically. In production, set the same keys
in your host's environment settings (Vercel → Project → Settings → Environment Variables, or your
server's process manager). Do not upload `.env` to the server.

---

## 2. Admin dashboard login

**URL:** `http://localhost:3000/login`

The form has two fields: **ভূমিকা** (role) and **সিক্রেট** (secret). The secret is checked against
the environment variable **for the role you selected**, so picking the wrong role fails even with a
valid secret.

### Role → secret → access

| Role in the form | Value in the form | Secret env var | Can reach |
| --- | --- | --- | --- |
| সুপার অ্যাডমিন | `super_admin` | `ADMIN_SECRET` | everything, including connecting Drive and publishing files |
| কনটেন্ট এডিটর | `content_editor` | `ADMIN_EDITOR_SECRET` | notices, events, posts, gallery, donations, downloads + media library (own categories) |
| ফলাফল ম্যানেজার | `results_manager` | `ADMIN_RESULTS_SECRET` | students, teachers, exams, results + media library (own categories) |

Drive categories per admin role:

| Role | Drive categories |
| --- | --- |
| super_admin | all 11 categories |
| content_editor | `notices`, `events.posters`, `gallery`, `downloads` |
| results_manager | `teachers.profiles`, `teachers.documents`, `academic.*`, `results` |

### Steps

1. Run `npm run dev` and wait for `Ready`.
2. Open `http://localhost:3000/login`.
3. Choose the role, paste the matching secret from `.env`.
4. You land on `/admin`. The sidebar shows **স্টোরেজ → মিডিয়া লাইব্রেরি** (`/admin/media`).
5. **Log out** with the button in the top bar (clears both `ghdm-admin` and `ghdm-role` cookies).

### Current local values

`npm run credentials -- --show` prints them. They are the `ADMIN_*` lines in `.env`
(`dev-admin-secret`, `dev-editor-secret`, `dev-results-secret` on a fresh checkout).

**Before production:** replace all three with long random strings, e.g.

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
```

Generate one per role, update `.env` (and the host's env vars) and restart. Anyone with a role's
secret has that role's full permissions — treat each secret as a password.

### How the session works (for troubleshooting)

- Two HttpOnly cookies: `ghdm-admin` (the secret) and `ghdm-role` (the role id).
- The proxy (`src/proxy.ts`) re-validates that the cookie secret matches the secret configured for
  *that* role before rendering any `/admin/*` page, and redirects to `/login` otherwise.
- A forged/edited role cookie cannot escalate, because the secret must match the role's own env var.
- Cookies are session cookies (close the browser → signed out) and are `Secure` when
  `NODE_ENV=production`, so they require HTTPS there.

---

## 3. Teacher portal login

**URL:** `http://localhost:3000/teacher/login`

Teachers do not use an email/password. Each teacher gets a long **access code** — that code *is*
their password. It is provisioned in `TEACHER_ACCOUNTS` in `.env`.

### Steps

1. Open `http://localhost:3000/teacher/login`.
2. Paste the teacher's `accessCode`.
3. You land on `/teacher`, which lists only that teacher's categories and only files they uploaded.
4. **প্রস্থান** (logout) is in the portal header.

If the page says **"শিক্ষক অ্যাকাউন্ট এখনও কনফিগার হয়নি"**, then `TEACHER_ACCOUNTS` or
`TEACHER_COOKIE_SECRET` is missing/invalid — the page also lists the exact missing variable names.

### The TEACHER_ACCOUNTS format

It is a single-line JSON array in `.env`:

```dotenv
TEACHER_ACCOUNTS=[{"id":"teacher-1","name":"মাওলানা আব্দুল্লাহ","accessCode":"PMBYovog5kWC","allowedCategories":["teachers.profiles","teachers.documents","academic.syllabus"]}]
```

| Field | Rules |
| --- | --- |
| `id` | unique, stable, letters/digits/dashes. Used as the owner id of uploaded files |
| `name` | display name shown in the portal header and in audit entries |
| `accessCode` | **at least 8 characters**. The teacher's password. Must be different per teacher |
| `allowedCategories` | subset of the safe list below. Anything else is silently dropped |

**Safe list** (institutional folders such as Notices, Administration, Events and the shared Gallery
can never be granted to a teacher):

| Category id | Drive folder |
| --- | --- |
| `teachers.profiles` | `Madrasa/Teachers/Profiles` (images only) |
| `teachers.documents` | `Madrasa/Teachers/Documents` |
| `academic.syllabus` | `Madrasa/Academic/Syllabus` |
| `academic.class-routines` | `Madrasa/Academic/Class-Routines` |
| `academic.exam-routines` | `Madrasa/Academic/Exam-Routines` |
| `results` | `Madrasa/Results` |
| `downloads` | `Madrasa/Downloads` |

### Adding a teacher

1. Generate a code: `node -e "console.log(require('crypto').randomBytes(9).toString('base64url'))"`
2. Append one JSON object to the array in `TEACHER_ACCOUNTS` (comma-separated, all on one line).
3. Save `.env`, restart `npm run dev`.
4. Verify with `npm run credentials` — the new name must appear with a ✓.

A malformed entry (missing `id`/`name`, code shorter than 8 characters, no valid category) is
**discarded silently**, which is why the check command exists. Removing a teacher from the array
invalidates their session on the next request.

### What teachers cannot do

- See other teachers' files or audit entries (filtered server-side by owner id).
- Reach `notices`, `administration`, `events.posters`, `gallery`.
- Publish anything publicly (that is an admin action), connect/disconnect Drive, or delete
  someone else's file.
- Escalate by editing their category list: the server clamps grants to the safe list above.
- Guess codes endlessly: five failed attempts from one IP lock that IP out for 10 minutes.

Sessions last 8 hours (`ghdm-teacher` cookie, HMAC-signed with `TEACHER_COOKIE_SECRET`).

---

## 4. Google Drive credentials — where to find them

Drive is the only part that needs an external account. Until these two values exist, the media
library shows an "OAuth কনফিগারেশন প্রয়োজন" warning and every upload returns
`503 DRIVE_NOT_CONFIGURED`. That is intentional: nothing pretends to work.

Use a **dedicated Google account for the madrasa** (e.g. `media@your-domain.org`), not a personal
one. The site only asks for the `drive.file` scope, so it can manage the files it creates and
nothing else in that account.

### Step by step (Google Cloud Console)

1. Sign in at <https://console.cloud.google.com> with the madrasa account.
2. Create a project (top bar → project selector → **New project**), e.g. `Madrasa Website`.
3. **APIs & Services → Library** → search **Google Drive API** → **Enable**.
4. **APIs & Services → OAuth consent screen**:
   - User type: **External** (a Workspace account can use Internal).
   - App name, support email, developer email.
   - **Scopes → Add or remove scopes** → add `.../auth/drive.file` (plus `openid`, `email`,
     `profile`).
   - While the app is in **Testing**, add the madrasa account under **Test users**, otherwise
     Google blocks the sign-in with "Access blocked".
5. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**.
   - **Authorised redirect URIs** — must match exactly, no trailing slash:
     - `http://localhost:3000/api/drive/oauth/callback`
     - later, for production: `https://your-domain.example/api/drive/oauth/callback`
   - **Create**. The dialog shows the **Client ID** and **Client secret**. The secret is also
     available afterwards: click the client in the list, or use **Download JSON** and read
     `client_secret`.
6. Copy both values into `.env`:

   ```dotenv
   GOOGLE_CLIENT_ID=1234567890-abcdef.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=GOCSPX-xxxxxxxxxxxxxxxx
   GOOGLE_DRIVE_REDIRECT_URI=http://localhost:3000/api/drive/oauth/callback
   ```

7. Restart `npm run dev`, then `npm run credentials` — both Drive lines should show ✓.
8. Sign in as **super admin** (`/login`) → `/admin/media` → **Google Drive সংযুক্ত করুন**.
9. Approve the consent screen with the madrasa account. You are returned to `/admin/media` with a
   success banner showing the connected email.

On success the app creates the full folder tree and stores the folder IDs, so it never creates
duplicates:

```text
Madrasa/
├── Teachers/{Profiles, Documents}
├── Notices/
├── Academic/{Syllabus, Class-Routines, Exam-Routines}
├── Results/
├── Events/Posters/
├── Gallery/
├── Downloads/
└── Administration/
```

### ImageKit public images

Public image uploads, including teacher profile photos, use ImageKit and do not require a Google
Drive OAuth connection. Configure `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, and
`IMAGEKIT_URL_ENDPOINT` from the ImageKit dashboard; keep the private key server-only. Follow
[`imagekit-integration.md`](./imagekit-integration.md) for setup and the required Prisma migration.
Administrative profile photos use the separate `administration.profiles` ImageKit category.
Google Drive remains in use for documents, private files, and uploads intentionally marked
institutional or private.

### Administrative CMS and English translation

The `/admin/administration` CMS is available to `owner` and `super_admin` roles. Its additive
`AdministrativePositionType` migration creates permanent principal/vice-principal rows and a
separate repeatable governing-board member table. Review the migration and verify `DATABASE_URL`
before applying it with `npm run db:migrate`; do not reset the database.

The project’s bilingual display helper falls back to Bengali when an English field is blank. The
repository had no Google Translate package or configured translation API before this feature. To
generate a missing English designation or message on save, optionally configure
`GOOGLE_TRANSLATE_API_KEY` with a Google Cloud Translation v2 API key. Existing/manual English
values are not automatically replaced, and names are not sent for translation. Without this key,
administrators can enter English manually and the site uses its existing Bengali fallback.

### `DRIVE_TOKEN_ENCRYPTION_KEY`

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

- Must decode to exactly **32 bytes** (AES-256-GCM). A wrong-length key is reported as missing, so
  the UI never claims Drive is ready when token storage would fail.
- It encrypts OAuth access/refresh tokens in PostgreSQL's `DriveConnection` record when
  `DATABASE_URL` is configured, or in `.data/drive-store.json` in local file-backed mode. Tokens
  never reach the browser and never appear in logs.
- **Keep it stable.** Changing it after Drive is connected makes the stored tokens unreadable; the
  media library then shows "পুনঃসংযোগ প্রয়োজন" and you press Connect again (files are untouched).
- Back it up with your other server secrets. Losing it costs one reconnection, not your files.

### Disconnecting

`/admin/media` → **সংযোগ বিচ্ছিন্ন** revokes the token at Google and deletes it locally. File
metadata stays so the library still lists what exists. Public previews remain available because
their reader-only Drive permissions do not depend on OAuth; private file operations and new uploads
require reconnecting. Reconnecting also synchronizes previously published files. In local
file-backed mode, deleting `.data/drive-store.json` disconnects **and** forgets local file records;
with `DATABASE_URL`, use the admin disconnect flow instead. Neither action deletes Drive file bytes.

---

## 5. Every environment variable

| Variable | Required | What it does | How to get it |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | recommended | canonical site URL for metadata/sitemap | your domain |
| `ADMIN_SECRET` | yes | super-admin login secret | you choose it (long random) |
| `ADMIN_EDITOR_SECRET` | yes | content-editor login secret | you choose it |
| `ADMIN_RESULTS_SECRET` | yes | results-manager login secret | you choose it |
| `GOOGLE_CLIENT_ID` | for Drive | OAuth client id | Google Cloud Console (section 4) |
| `GOOGLE_CLIENT_SECRET` | for Drive | OAuth client secret — server only | same dialog / client JSON |
| `GOOGLE_DRIVE_REDIRECT_URI` | for Drive | must match the console entry exactly | your own URL |
| `DRIVE_TOKEN_ENCRYPTION_KEY` | for Drive | 32-byte base64 key for token encryption | `node -e "…randomBytes(32)…"` |
| `IMAGEKIT_PUBLIC_KEY` | for public images | ImageKit upload public key | ImageKit dashboard |
| `IMAGEKIT_PRIVATE_KEY` | for public images | server-only upload signing and file-management key | ImageKit dashboard |
| `IMAGEKIT_URL_ENDPOINT` | for public images | HTTPS ImageKit URL endpoint | ImageKit dashboard |
| `GOOGLE_TRANSLATE_API_KEY` | optional | generate missing English administrative designations/messages | Google Cloud Translation v2 |
| `DATABASE_URL` | for PostgreSQL | institutional Drive metadata database | hosting database connection string |
| `DRIVE_ROOT_FOLDER_NAME` | optional | Drive root folder name (default `Ghuradumbur Madrasa`) | your choice |
| `DRIVE_MAX_UPLOAD_MB` | optional | upload size cap in MB (default `20`) | your choice |
| `BETTER_AUTH_SECRET` | for Better Auth | signs and encrypts authentication sessions | generate 32 random bytes |
| `BETTER_AUTH_URL` | for Better Auth | canonical application origin | your local or production URL |
| `RESEND_API_KEY` | password-reset OTP | sends OTP email | Resend dashboard |
| `RESEND_FROM_EMAIL` | password-reset OTP | verified sender address | Resend verified domain |

`DRIVE_ROOT_FOLDER_NAME` and `DRIVE_MAX_UPLOAD_MB` are read on every request, so changing them does
not require a reconnect (the size cap is enforced server-side *and* in the UI).

---

## 6. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `/admin/*` bounces to `/login` | no Better Auth session or role is not allowed | sign in with an owner/admin account |
| Login is "unauthorized" | the account role is `user` or `teacher` | assign an admin role in Prisma and sign in again |
| `/teacher/*` bounces to `/teacher/login` | no teacher session or role is not `teacher` | sign in with a Teacher account |
| Password-reset OTP not received | `RESEND_API_KEY` or `RESEND_FROM_EMAIL` is missing/invalid | configure Resend; development mode prints the OTP server-side |

## 7. Better Auth account provisioning

Public registration is disabled. Owner, administrator, and teacher accounts are created by
the institution owner or a database administrator.

Supported Prisma roles:

| Role | Access |
| --- | --- |
| `owner` | all admin areas and institutional Drive connection management |
| `super_admin` | all admin areas and institutional Drive connection management |
| `content_editor` | content, media, and public publishing |
| `results_manager` | academic, results, teachers, students, and media |
| `teacher` | only the categories in `TeacherProfile.allowedCategories` |

Before the first login, apply the migrations and create the owner account through the owner
workflow or Prisma. The account's email must be unique. The login number is stored in the
Better Auth `username` field and may be entered instead of email.

### Seeded development accounts

> Run seed commands only against the verified Madrasa PostgreSQL database. The full seed
> provisions owner/admin accounts; the notices-only command skips user and account records.
> Verify `DATABASE_URL` before running either command.

After the Better Auth tables exist, run:

```powershell
npm run db:seed
```

The notice fixture is demo content, not verified institutional data. To insert only
missing notice IDs without creating or updating any user or account records, use:

```powershell
npm run db:seed:notices
```

Verify `DATABASE_URL` points to the intended Madrasa database before running this
command. Existing notice IDs are skipped and never updated.

Default local usernames and passwords:

| Role | Username | Password |
| --- | --- | --- |
| Owner | `owner` | `Owner-Dev-Password-2026` |
| Super Admin | `superadmin` | `SuperAdmin-Dev-Password-2026` |

Both accounts are idempotently updated by the seed. Change these values through
`SEED_OWNER_*` and `SEED_SUPER_ADMIN_*` environment variables before any shared
or production deployment.
| Teacher code rejected | code shorter than 8 chars, or teacher removed | regenerate ≥8 chars; check the array |
| "অনেকবার ভুল কোড দেওয়া হয়েছে" | 5 failed attempts from one IP | wait 10 minutes (in-memory limiter, resets on restart) |
| "OAuth কনফিগারেশন প্রয়োজন — GOOGLE_CLIENT_ID, …" | missing Drive env | add the values, restart |
| `503 DRIVE_NOT_CONFIGURED` on upload | same as above | same |
| Google shows `redirect_uri_mismatch` | console URI ≠ `GOOGLE_DRIVE_REDIRECT_URI`, or port differs | make them byte-identical; `localhost` ≠ `127.0.0.1` |
| Google shows "Access blocked / app not verified" | consent screen still in Testing and this account is not a test user | add the account as a test user, or publish the app |
| "Google Drive access was not granted." | consent was cancelled | press Connect again and accept all scopes |
| "The Google Drive connection request expired…" | the OAuth attempt sat for over 10 minutes | press Connect again |
| "পুনঃসংযোগ প্রয়োজন" / "authorization is no longer valid" | refresh token revoked or expired (password change, revoke, 6 months idle) | press **সংযুক্ত করুন** again |
| "Only a super admin can connect or disconnect" | signed in as editor/results manager | switch to `super_admin` |
| `403 CSRF_ORIGIN_MISMATCH` | page origin ≠ request host (proxy, `127.0.0.1`, port change) | open the app on the exact host/port you configured |
| `403 CATEGORY_FORBIDDEN` | your role/teacher grant does not include that category | use an allowed category or ask a super admin |
| "The file content does not match its type." | renamed file (e.g. PDF saved as .jpg) | upload the real file type |
| "The file is larger than the 20 MB limit." | over `DRIVE_MAX_UPLOAD_MB` | raise the cap or compress |
| "This file is no longer inside its managed Madrasa folder." | the file was moved in Drive | move it back, or delete the record and re-upload |
| "The Google Drive storage quota is full." | account out of space | free space / use another account |
| Storage bar says info unavailable | `drive.file` scope does not expose quota for that account | expected; uploads still work |

Every failed mutation is written to the audit log with the reason (visible in
`/admin/media → সাম্প্রতিক কার্যক্রম`), and tokens are never included.

---

## 7. Production checklist

- [ ] Replace all three `ADMIN_*` secrets with unique random values.
- [ ] Generate a fresh `DRIVE_TOKEN_ENCRYPTION_KEY` for production and store it in your password
      manager / secret store.
- [ ] New `TEACHER_COOKIE_SECRET`; real teacher accounts with unique codes; remove demo teachers.
- [ ] Add the production redirect URI (`https://…/api/drive/oauth/callback`) to the OAuth client.
- [ ] Serve over HTTPS (cookies are `Secure` when `NODE_ENV=production`).
- [ ] Publish the OAuth consent screen (or keep it Internal with a Workspace account).
- [ ] Set `DRIVE_MAX_UPLOAD_MB` to what your host allows per request.
- [ ] Configure the three ImageKit environment variables and apply the reviewed additive ImageKit
      migration before deploying code that reads `ImageKitAsset`.
- [ ] Confirm `.env` and `.data/` are not in version control (`git check-ignore .env .data/drive-store.json`).
- [ ] Back up `.data/drive-store.json` — it holds the only mapping from site records to Drive files.
- [ ] Decide on the future database migration (section 8) before running multiple instances: the
      current store is a single-process file.

---

## 8. Roadmap after this phase

The Drive integration is deliberately layered so these can be added without rewriting it.

**Phase A — Email notifications ("sending")**
- Add `RESEND_API_KEY` / SMTP settings to `.env` and a `src/lib/notify.ts` service.
- Hook it into existing server actions: new notice, new result, donation receipt.
- Notify the super admin when a teacher uploads into a category that needs review.
- Queue/retry failures; never let a mail failure block the original action.

**Phase B — Logging & observability**
- Today: `DriveAuditEntry` in `.data/drive-store.json` + `console.error` for 5xx.
- Next: structured JSON logging (`requestId`, `actorId`, `action`, `outcome`) with a small logger
  module; ship to your host's log drain.
- Add retention (audit already caps at 500 entries) and an admin-only log page.
- Alert on: repeated `DRIVE_RECONNECT_REQUIRED`, quota exceeded, spikes in upload failures.

**Phase C — Upload hardening**
- Virus/malware scanning before the Drive upload (ClamAV sidecar or a scanning API).
- Resumable uploads for large files, image thumbnailing/compression before upload.
- Per-teacher quota, duplicate detection (hash), and a quarantine folder for flagged files.

**Phase D — Database migration (implemented)**
- Prisma persists Drive files, connections, folders, and audit entries when `DATABASE_URL` is set.
- Keep the `.data/drive-store.json` fallback for single-instance local development; production
  deployments should use PostgreSQL and apply the checked-in migrations.
- Move teacher accounts from `TEACHER_ACCOUNTS` to a `Teacher` table with hashed codes and real
  per-teacher grants; replace shared admin secrets with hashed passwords + sessions.
- Required before running more than one app instance if using the file-backed fallback.

**Phase E — Content integration**
- Notice attachments already use a Prisma foreign key and are shared publicly only while a
  published/scheduled notice uses them. Add similar relations for events/results if those sections
  need Drive-managed attachments.
