import "server-only"

import { PrismaPostRepository } from "./prisma/repository"
import type { PostRepository } from "./repository"

const postRepository: PostRepository = new PrismaPostRepository()

export function getPostRepository(): PostRepository {
  return postRepository
}
