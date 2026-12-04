import type { Event, EventInput, EventListFilters, EventListResult } from "./types"

export interface EventRepository {
  list(filters?: EventListFilters): Promise<EventListResult>
  getById(id: string): Promise<Event | null>
  getBySlug(slug: string): Promise<Event | null>
  create(input: EventInput): Promise<Event>
  update(id: string, input: EventInput): Promise<Event | null>
  delete(id: string): Promise<boolean>
  slugExists(slug: string, excludeId?: string): Promise<boolean>
}
