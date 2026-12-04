import "server-only"

import { PrismaEventRepository } from "./prisma/repository"
import { mockEventRepository } from "./mock/repository"
import type { EventRepository } from "./repository"

const prismaEventRepository = new PrismaEventRepository()

export function getEventRepository(): EventRepository {
  if (process.env.EVENTS_DATA_SOURCE === "prisma") {
    return prismaEventRepository
  }
  if (process.env.EVENTS_DATA_SOURCE && process.env.EVENTS_DATA_SOURCE !== "mock") {
    throw new Error(`Unsupported EVENTS_DATA_SOURCE: ${process.env.EVENTS_DATA_SOURCE}`)
  }
  return mockEventRepository
}
