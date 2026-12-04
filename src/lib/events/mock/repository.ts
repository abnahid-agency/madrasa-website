import type { Event, EventInput, EventListFilters, EventListResult } from "../types"
import type { EventRepository } from "../repository"

const placeholder = (seed: string) => `https://picsum.photos/seed/madrasa-event-${seed}/960/600`
const now = "2026-12-03T00:00:00.000Z"

const seedEvents: Event[] = [
  {
    id: "event-milad-2026",
    slug: "annual-milad-dua-mahfil-2026",
    titleBn: "বার্ষিক মিলাদ ও দোয়া মাহফিল ২০২৬",
    titleEn: "Annual Milad & Dua Mahfil 2026",
    shortDescBn: "মাদরাসার বার্ষিক মিলাদ ও দোয়া মাহফিল।",
    shortDescEn: "The madrasah's annual milad and dua mahfil.",
    bodyBn: "শিক্ষার্থী, শিক্ষক ও অভিভাবকদের অংশগ্রহণে বার্ষিক মিলাদ ও দোয়া মাহফিল অনুষ্ঠিত হবে।",
    bodyEn: "The annual milad and dua mahfil brings together students, teachers and guardians.",
    eventDate: "2026-10-12T09:00:00.000Z",
    locationBn: "মাদরাসা প্রাঙ্গণ",
    locationEn: "Madrasah campus",
    status: "PUBLISHED",
    publishedAt: "2026-09-20T08:00:00.000Z",
    coverImageUrl: placeholder("milad"),
    coverImageAltBn: "পরীক্ষামূলক placeholder ছবি—বাস্তব মাদরাসার ছবি নয়",
    coverImageAltEn: "Test placeholder image—not a real madrasah photograph",
    gallery: [],
    createdAt: now,
    updatedAt: now,
  },
  {
    id: "event-sports-2027",
    slug: "annual-sports-competition-2027",
    titleBn: "বার্ষিক ক্রীড়া প্রতিযোগিতা ২০২৭",
    titleEn: "Annual Sports Competition 2027",
    shortDescBn: "শিক্ষার্থীদের বার্ষিক ক্রীড়া প্রতিযোগিতা।",
    shortDescEn: "The annual sports competition for students.",
    bodyBn: "শিক্ষার্থীদের অংশগ্রহণে বিভিন্ন ক্রীড়া প্রতিযোগিতা অনুষ্ঠিত হবে।",
    bodyEn: "Students will take part in a range of sporting events.",
    eventDate: "2027-01-20T08:00:00.000Z",
    locationBn: "মাদরাসার খেলার মাঠ",
    locationEn: "Madrasah sports ground",
    status: "PUBLISHED",
    publishedAt: "2026-11-20T08:00:00.000Z",
    coverImageUrl: placeholder("sports"),
    coverImageAltBn: "পরীক্ষামূলক placeholder ছবি—বাস্তব মাদরাসার ছবি নয়",
    coverImageAltEn: "Test placeholder image—not a real madrasah photograph",
    gallery: [],
    createdAt: now,
    updatedAt: now,
  },
  {
    id: "event-prize-2027",
    slug: "annual-prize-giving-2027",
    titleBn: "বার্ষিক পুরস্কার বিতরণী ২০২৭",
    titleEn: "Annual Prize-Giving Ceremony 2027",
    shortDescBn: "কৃতী শিক্ষার্থীদের সম্মাননা ও পুরস্কার বিতরণ।",
    shortDescEn: "Awards and recognition for outstanding students.",
    bodyBn: "শিক্ষাবর্ষে কৃতিত্বের জন্য শিক্ষার্থীদের পুরস্কৃত করা হবে।",
    bodyEn: "Students will be recognized for their achievements during the academic year.",
    eventDate: "2027-02-15T10:00:00.000Z",
    locationBn: "মাদরাসা মিলনায়তন",
    locationEn: "Madrasah auditorium",
    status: "DRAFT",
    publishedAt: null,
    coverImageUrl: placeholder("prize"),
    coverImageAltBn: "পরীক্ষামূলক placeholder ছবি—বাস্তব মাদরাসার ছবি নয়",
    coverImageAltEn: "Test placeholder image—not a real madrasah photograph",
    gallery: [],
    createdAt: now,
    updatedAt: now,
  },
  {
    id: "event-study-tour-2027",
    slug: "educational-study-tour-2027",
    titleBn: "শিক্ষা সফর ২০২৭",
    titleEn: "Educational Study Tour 2027",
    shortDescBn: "শিক্ষার্থীদের জন্য শিক্ষা ও অভিজ্ঞতাভিত্তিক সফর।",
    shortDescEn: "An educational and experiential trip for students.",
    bodyBn: "শিক্ষার্থীদের পাঠ্যক্রমের সঙ্গে সম্পর্কিত একটি শিক্ষা সফরের আয়োজন করা হবে।",
    bodyEn: "A study tour connected with the students' curriculum will be arranged.",
    eventDate: "2027-03-10T07:00:00.000Z",
    locationBn: "নির্ধারিত শিক্ষা সফরকেন্দ্র",
    locationEn: "Designated study-tour destination",
    status: "DRAFT",
    publishedAt: null,
    coverImageUrl: placeholder("tour"),
    coverImageAltBn: "পরীক্ষামূলক placeholder ছবি—বাস্তব মাদরাসার ছবি নয়",
    coverImageAltEn: "Test placeholder image—not a real madrasah photograph",
    gallery: [],
    createdAt: now,
    updatedAt: now,
  },
  {
    id: "event-cultural-2026",
    slug: "student-cultural-programme-2026",
    titleBn: "শিক্ষার্থীদের সাংস্কৃতিক অনুষ্ঠান ২০২৬",
    titleEn: "Student Cultural Programme 2026",
    shortDescBn: "শিক্ষার্থীদের অংশগ্রহণে সাংস্কৃতিক পরিবেশনা।",
    shortDescEn: "Cultural performances featuring students.",
    bodyBn: "শিক্ষার্থীরা পরিবেশনা ও আবৃত্তির মাধ্যমে অনুষ্ঠানে অংশ নেবে।",
    bodyEn: "Students will take part through presentations and recitations.",
    eventDate: "2026-11-18T10:00:00.000Z",
    locationBn: "মাদরাসা প্রাঙ্গণ",
    locationEn: "Madrasah campus",
    status: "PUBLISHED",
    publishedAt: "2026-10-30T08:00:00.000Z",
    coverImageUrl: placeholder("culture"),
    coverImageAltBn: "পরীক্ষামূলক placeholder ছবি—বাস্তব মাদরাসার ছবি নয়",
    coverImageAltEn: "Test placeholder image—not a real madrasah photograph",
    gallery: [],
    createdAt: now,
    updatedAt: now,
  },
  {
    id: "event-religious-2027",
    slug: "religious-gathering-2027",
    titleBn: "ধর্মীয় আলোচনা ও দোয়া অনুষ্ঠান ২০২৭",
    titleEn: "Religious Gathering and Prayer 2027",
    shortDescBn: "ধর্মীয় আলোচনা ও দোয়ার আয়োজন।",
    shortDescEn: "A gathering for religious discussion and prayer.",
    bodyBn: "শিক্ষার্থী ও অভিভাবকদের অংশগ্রহণে ধর্মীয় আলোচনা ও দোয়ার আয়োজন করা হবে।",
    bodyEn: "Students and guardians are invited to a religious discussion and prayer gathering.",
    eventDate: "2027-04-04T09:00:00.000Z",
    locationBn: "মাদরাসা মসজিদ",
    locationEn: "Madrasah mosque",
    status: "ARCHIVED",
    publishedAt: null,
    coverImageUrl: placeholder("gathering"),
    coverImageAltBn: "পরীক্ষামূলক placeholder ছবি—বাস্তব মাদরাসার ছবি নয়",
    coverImageAltEn: "Test placeholder image—not a real madrasah photograph",
    gallery: [],
    createdAt: now,
    updatedAt: now,
  },
]

type EventStore = { events: Event[] }
const globalForEvents = globalThis as typeof globalThis & { ghdmEventStore?: EventStore }
const store = globalForEvents.ghdmEventStore ?? { events: structuredClone(seedEvents) }
globalForEvents.ghdmEventStore = store

function sortAndFilter(events: Event[], filters: EventListFilters): Event[] {
  const query = filters.query?.trim().toLocaleLowerCase()
  return events
    .filter((event) => !filters.publishedOnly || event.status === "PUBLISHED")
    .filter((event) => !filters.status || filters.status === "ALL" || event.status === filters.status)
    .filter((event) => !query || [event.titleBn, event.titleEn, event.slug].some((value) => value.toLocaleLowerCase().includes(query)))
    .sort((left, right) => {
      const direction = filters.sort === "asc" ? 1 : -1
      return direction * (Date.parse(left.eventDate) - Date.parse(right.eventDate))
    })
}

export const mockEventRepository: EventRepository = {
  async list(filters = {}) {
    const page = Math.max(1, filters.page ?? 1)
    const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 10))
    const matched = sortAndFilter(store.events, filters)
    return {
      items: matched.slice((page - 1) * pageSize, page * pageSize).map((event) => structuredClone(event)),
      total: matched.length,
      page,
      pageSize,
    } satisfies EventListResult
  },
  async getById(id) {
    const event = store.events.find((item) => item.id === id)
    return event ? structuredClone(event) : null
  },
  async getBySlug(slug) {
    const event = store.events.find((item) => item.slug === slug)
    return event ? structuredClone(event) : null
  },
  async create(input: EventInput) {
    const event: Event = {
      ...structuredClone(input),
      id: `event-${crypto.randomUUID()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    store.events.unshift(event)
    return structuredClone(event)
  },
  async update(id, input) {
    const index = store.events.findIndex((item) => item.id === id)
    if (index < 0) return null
    const old = store.events[index]
    const event: Event = {
      ...structuredClone(input),
      id,
      createdAt: old.createdAt,
      updatedAt: new Date().toISOString(),
    }
    store.events[index] = event
    return structuredClone(event)
  },
  async delete(id) {
    const index = store.events.findIndex((item) => item.id === id)
    if (index < 0) return false
    store.events.splice(index, 1)
    return true
  },
  async slugExists(slug, excludeId) {
    return store.events.some((event) => event.slug === slug && event.id !== excludeId)
  },
}
