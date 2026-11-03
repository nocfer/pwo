/**
 * Date utility functions
 */

/**
 * Get the Monday-based day of week index (0 = Monday, 6 = Sunday)
 */
export function getMondayBasedDayIndex(date: Date): number {
  // JavaScript getDay() returns 0 for Sunday, 1 for Monday, etc.
  // We want 0 for Monday, 6 for Sunday
  return (date.getDay() + 6) % 7
}

/**
 * Get the start of the week (Monday) for a given date
 */
export function getWeekStart(date: Date): Date {
  const d = new Date(date)
  const dayIndex = getMondayBasedDayIndex(d)
  d.setDate(d.getDate() - dayIndex)
  d.setHours(0, 0, 0, 0)
  return d
}

/**
 * Format a date to YYYY-MM-DD string
 */
export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toISOString().slice(0, 10)
}

/**
 * Get today's Monday-based day index
 */
export function getTodayIndex(): number {
  return getMondayBasedDayIndex(new Date())
}

/** YYYY-MM-DD of the local calendar day `date` falls on. */
export function formatLocalDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${month}-${day}`
}

/** `date` moved by `days` local calendar days (DST-safe). */
export function addDays(date: Date, days: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}
