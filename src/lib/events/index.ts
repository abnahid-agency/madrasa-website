import "server-only"

import { PrismaEventRepository } from "./prisma/repository"
import type { EventRepository } from "./repository"

const prismaEventRepository = new PrismaEventRepository()

export function getEventRepository(): EventRepository {
  return prismaEventRepository
}
