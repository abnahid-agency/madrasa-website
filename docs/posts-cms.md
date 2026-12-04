# Unified posts and events CMS

## Content model and compatibility

`Post` is the published content source for announcements, news, general posts,
campus activities, educational programs, competitions, galleries, and events.
`PostImage` stores ordered gallery items and captions/alt text. Event date,
time, and location fields are optional and used only for event-type posts.

The migration `20261204213500_unified_posts_cms` is additive. It creates the
unified content tables, adds ImageKit metadata fields, copies existing
PostgreSQL `Event` and event-gallery rows into `Post`, and leaves the original
`Event`, `GalleryAlbum`, `GalleryImage`, and `MediaAsset` records intact.
Existing slugs and public `/events/[slug]` URLs are preserved through redirects
to `/posts/[slug]`. Slug changes in the new editor are also recorded in
`PostSlugRedirect`.

The older `.data/madrasa-content.json` store is outside PostgreSQL migrations.
After backing up the target database and applying reviewed migrations, run
`pnpm db:migrate:posts` from the same environment that contains that file.
The import is idempotent by slug, keeps existing image URLs and metadata, and
does not upload or copy image files. It imports the legacy events, standalone
gallery albums, and saved posts that are not already present in PostgreSQL.
Do not delete or archive the legacy JSON or Event tables until the imported
content and public URLs have been verified.

## Migration and deployment

1. Back up the target PostgreSQL database and retain a copy of
   `.data/madrasa-content.json` if it contains unpublished admin changes.
2. Review migration status and the additive SQL before applying it:
   `pnpm exec prisma migrate status`
3. Generate the client and apply migrations only to the reviewed target:
   `pnpm exec prisma generate` and `pnpm exec prisma migrate deploy`.
4. Import the file-backed content with `pnpm db:migrate:posts`.
5. Verify post counts, event/gallery slugs, featured images, and gallery order
   in the admin and public pages before removing any legacy source data.

The migration deliberately does not drop old tables or write to a database
during application startup. Database migrations and the legacy JSON import
must be run explicitly by an operator with a verified backup and target.

## ImageKit uploads

New featured and gallery images are sent to the authenticated
`/api/admin/posts/media` route, validated and converted to WebP with Sharp on
the server, then uploaded to the ImageKit `/madrasa/posts` folder. PostgreSQL
stores the ImageKit file ID, URL, WebP metadata, dimensions, and content hash.
Identical optimized WebP uploads reuse the existing asset. If the metadata
write fails, the route attempts to remove the newly uploaded remote object.
ImageKit private credentials are server-only.

Configure `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, and
`IMAGEKIT_URL_ENDPOINT` on the server. New CMS uploads do not use local
filesystem storage or the legacy event-media upload endpoint. Existing
ImageKit, R2, and local image URLs are retained during migration rather than
downloaded and re-uploaded.

## Public presentation and SEO

All new content uses `/posts/[slug]`. The detail page uses a wide featured
image followed by title, dates/metadata, sanitized rich text, optional gallery,
and same-type published related posts. Gallery images open in the existing
lightbox. Dynamic canonical/Open Graph/Twitter metadata, breadcrumbs, Article
or Event JSON-LD, and published-content entries in `/sitemap.xml` are generated
from published posts. Events without an actual event date use Article
structured data instead of invalid Event data.

The admin event routes now redirect to the unified Posts screens. Draft and
archived posts are not exposed publicly; scheduled publication is not enabled.
