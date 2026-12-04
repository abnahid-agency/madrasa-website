# Legacy Event module compatibility

The admin and public event experiences now use the unified Posts CMS. The
legacy admin routes redirect to `/admin/posts`, and public `/events` URLs
redirect to `/posts` while preserving the original slug. The old
`Event`, `GalleryAlbum`, `GalleryImage`, and `MediaAsset` tables remain in
place so existing records and image URLs are retained during migration.

The legacy event media upload endpoint returns HTTP 410; new uploads must use
the ImageKit-backed Posts editor. Do not remove the legacy tables or local
content file until the migration and import are applied and the resulting
posts and galleries are verified.

See [Unified posts and events CMS](./posts-cms.md) for the schema, migration,
ImageKit upload, and rollback/deployment workflow.
