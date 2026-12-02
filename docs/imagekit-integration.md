# ImageKit public images

ImageKit serves explicitly public images independently of Google Drive OAuth. Google Drive
continues to store documents and files marked institutional or private. ImageKit URLs are public:
do not upload confidential, student, or otherwise restricted images to these categories.

## Configuration

Create an ImageKit account and add these server environment variables:

```dotenv
IMAGEKIT_PUBLIC_KEY=...
IMAGEKIT_PRIVATE_KEY=...
IMAGEKIT_URL_ENDPOINT=https://ik.imagekit.io/your_imagekit_id
```

The private key must never be exposed to a browser, committed to source control, or added to a
`NEXT_PUBLIC_*` variable. The endpoint must use HTTPS. Configure the same values in local and
production environments separately. `IMAGEKIT_URL_ENDPOINT` must also be present during the
Next.js build because `next.config.ts` uses it to allow images from that specific endpoint; rebuild
after changing the endpoint.

## Upload and preview flow

- The admin media library routes public images in `teachers.profiles`, `events.posters`, and
  `gallery` to ImageKit. Institutional/private images and all documents continue to use Drive.
- Teacher profile images upload directly from the browser using a short-lived, server-signed
  ImageKit authorization. The server verifies the returned ImageKit file and stores its metadata
  in `ImageKitAsset`.
- Public teacher pages render the stored ImageKit URL directly. They do not request Google OAuth
  tokens or use the authenticated Drive content route.
- The ImageKit asset panel lists uploaded assets and allows their uploader or a super admin to
  copy public links or delete unused images. A teacher profile image must be detached first.
- Uploading an asset in `events.posters` or `gallery` does not publish or associate it with an
  event/gallery record. Those CMS relationships are not implemented yet.

## Database deployment

The additive migration adds `ImageKitAsset` and `Teacher.photoProvider`; existing teacher records
default to the Drive provider and are preserved. Review the migration and take a backup before
applying it. Apply with the repository's normal migration process before deploying code that
queries `ImageKitAsset`. Do not reset the database or make existing private Drive files public.

## Validation and operational checks

1. Configure the three ImageKit variables and the target database.
2. Apply the migration in the intended environment.
3. Run `pnpm exec prisma validate`, `pnpm exec prisma generate`, `pnpm exec tsc --noEmit`, and
   `pnpm lint`.
4. As an authorized administrator, upload a JPG/PNG/WebP profile image and confirm it appears in
   the ImageKit asset panel and on the public teacher page.
5. Disconnect Drive OAuth and confirm the saved ImageKit image still renders. Confirm document and
   private Drive workflows still require their existing authorization.
6. Repeat with a dedicated non-production ImageKit account and database before production rollout.

Live provider uploads and production migration must be tested only against explicitly selected
test accounts/databases. This repository's implementation does not apply migrations automatically.
