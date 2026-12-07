import { describe, expect, it } from 'vitest'
import { parseIcs } from './ics'

// Shaped like an iCloud public calendar. Chicago is UTC-6 in winter.
const ICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Apple Inc.//iCloud//EN
X-WR-CALNAME:Home
BEGIN:VTIMEZONE
TZID:America/Chicago
BEGIN:DAYLIGHT
TZOFFSETFROM:-0600
TZOFFSETTO:-0500
DTSTART:20070311T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU
TZNAME:CDT
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:-0500
TZOFFSETTO:-0600
DTSTART:20071104T020000
RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU
TZNAME:CST
END:STANDARD
END:VTIMEZONE
BEGIN:VEVENT
UID:one-off
DTSTART;TZID=America/Chicago:20261130T153000
DTEND;TZID=America/Chicago:20261130T163000
SUMMARY:Dentist
LOCATION:Main St
END:VEVENT
BEGIN:VEVENT
UID:weekly
DTSTART;TZID=America/Chicago:20250106T070000
DTEND;TZID=America/Chicago:20250106T080000
RRULE:FREQ=WEEKLY;BYDAY=MO,WE
EXDATE;TZID=America/Chicago:20261202T070000
SUMMARY:Gym
END:VEVENT
BEGIN:VEVENT
UID:weekly
RECURRENCE-ID;TZID=America/Chicago:20261130T070000
DTSTART;TZID=America/Chicago:20261130T090000
DTEND;TZID=America/Chicago:20261130T100000
SUMMARY:Gym (late)
END:VEVENT
BEGIN:VEVENT
UID:allday
DTSTART;VALUE=DATE:20261130
DTEND;VALUE=DATE:20261201
SUMMARY:Aspen's birthday
END:VEVENT
BEGIN:VEVENT
UID:daily-old
DTSTART;TZID=America/Chicago:20150101T120000
DTEND;TZID=America/Chicago:20150101T121500
RRULE:FREQ=DAILY
SUMMARY:Vitamins
END:VEVENT
BEGIN:VEVENT
UID:cancelled
DTSTART;TZID=America/Chicago:20261130T180000
DTEND;TZID=America/Chicago:20261130T190000
STATUS:CANCELLED
SUMMARY:Dinner
END:VEVENT
END:VCALENDAR`

// Monday 30 Nov 2026, the whole day in Chicago
const monday = {
  from: new Date('2026-11-30T06:00:00Z'),
  to: new Date('2026-12-01T06:00:00Z'),
  fromDay: '2026-11-30',
  toDay: '2026-11-30',
}

describe('reading .ics calendars', () => {
  it('lists the day with repeats, moves and cancellations handled', () => {
    const { name, events } = parseIcs(ICS, monday)
    expect(name).toBe('Home')
    expect(events.map((e) => e.title)).toEqual(["Aspen's birthday", 'Gym (late)', 'Vitamins', 'Dentist'])
    const dentist = events.find((e) => e.title === 'Dentist')!
    expect(dentist.start).toBe('2026-11-30T21:30:00.000Z') // 3:30 pm Chicago
    expect(dentist.location).toBe('Main St')
    expect(events[0]).toMatchObject({ allDay: true, start: '2026-11-30', end: '2026-12-01' })
  })

  it('skips excluded dates', () => {
    const wed = {
      from: new Date('2026-12-02T06:00:00Z'),
      to: new Date('2026-12-03T06:00:00Z'),
      fromDay: '2026-12-02',
      toDay: '2026-12-02',
    }
    expect(parseIcs(ICS, wed).events.map((e) => e.title)).toEqual(['Vitamins'])
  })

  it('handles a week', () => {
    const week = { ...monday, to: new Date('2026-12-07T06:00:00Z'), toDay: '2026-12-06' }
    const gyms = parseIcs(ICS, week).events.filter((e) => e.title.startsWith('Gym'))
    expect(gyms.length).toBe(1) // Mon moved, Wed excluded, next Mon is outside
  })

  it('reads feeds with plain UTC times and no calendar name (like Partiful)', () => {
    const feed = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Example//EN\r\nBEGIN:VEVENT\r\nUID:party-1\r\nDTSTART:20261201T013000Z\r\nDTEND:20261201T040000Z\r\nSUMMARY:Friendsgiving\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`
    const { name, events } = parseIcs(feed, monday, 'Partiful')
    expect(name).toBe('Partiful')
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ title: 'Friendsgiving', start: '2026-12-01T01:30:00.000Z', calendar: 'Partiful' })
  })
})
