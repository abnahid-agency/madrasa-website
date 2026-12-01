This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Signing in (admin & teachers)

This project has two private areas that are separate from the public website:

| Area | URL | Credential |
| --- | --- | --- |
| Admin dashboard (incl. Media Library / Google Drive) | `/login` | role + secret from `.env` |
| Teacher portal (scoped file uploads) | `/teacher/login` | per-teacher access code from `TEACHER_ACCOUNTS` |

Show the current local credentials without opening `.env`:

```bash
npm run credentials             # masked
npm run credentials -- --show   # full values
```

Every environment variable, how to obtain the Google OAuth client and the token encryption key,
login walkthroughs, troubleshooting and the production checklist are documented in
**[docs/credentials-and-login.md](docs/credentials-and-login.md)**.
The Google Drive architecture and security model are in
[docs/google-drive-integration.md](docs/google-drive-integration.md).

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
