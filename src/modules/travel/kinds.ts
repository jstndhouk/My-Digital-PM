import type { TripItemKind } from '@/data/types'

/** Booking kinds, in the order they're offered. Packing items are their own list. */
export const BOOKING_KINDS: { value: Exclude<TripItemKind, 'packing'>; label: string; emoji: string }[] = [
  { value: 'flight', label: 'Flight', emoji: '✈️' },
  { value: 'lodging', label: 'Lodging', emoji: '🏨' },
  { value: 'transport', label: 'Car / train', emoji: '🚗' },
  { value: 'activity', label: 'Activity', emoji: '🎟️' },
  { value: 'other', label: 'Other', emoji: '📌' },
]
export const kindInfo = (k: TripItemKind) => BOOKING_KINDS.find((b) => b.value === k) ?? BOOKING_KINDS[4]
