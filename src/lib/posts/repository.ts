import type {
  ContentPost,
  PostDashboardStats,
  PostInput,
  PostListFilters,
  PostListResult,
} from "./types"

export interface PostRepository {
  list(filters?: PostListFilters): Promise<PostListResult>
  getById(id: string): Promise<ContentPost | null>
  getBySlug(slug: string, publishedOnly?: boolean): Promise<ContentPost | null>
  getSlugRedirect(slug: string): Promise<string | null>
  stats(): Promise<PostDashboardStats>
  create(input: PostInput): Promise<ContentPost>
  update(id: string, input: PostInput): Promise<ContentPost | null>
  delete(id: string): Promise<boolean>
  slugExists(slug: string, excludeId?: string): Promise<boolean>
}
