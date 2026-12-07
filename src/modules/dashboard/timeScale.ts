// The timeline's time scale: 6 AM to 10 PM across the screen.
export const START_HOUR = 6
export const END_HOUR = 22
export const HOURS = END_HOUR - START_HOUR

/** Where a time falls along the line, as a percentage (clamped to the edges). */
export function xPct(d: Date): number {
  const h = d.getHours() + d.getMinutes() / 60
  return Math.min(100, Math.max(0, ((h - START_HOUR) / HOURS) * 100))
}
