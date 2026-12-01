/**
 * Barrel for the admin mock-data layer.
 *
 * UI code should import from here (or from the individual services) and never
 * touch the seed arrays directly. Every export below is the future contract a
 * real database service must satisfy.
 */

export * from "./types"
export * from "./notice-meta"
export { getDashboardData, upcomingEventRows, type UpcomingEventRow } from "./dashboard.mock"
export { seedPeople } from "./teachers.mock"
export { seedEvents } from "./events.mock"
export { seedExams } from "./academic.mock"
export { seedResults } from "./results.mock"
