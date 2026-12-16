import { mondayOf, parisTime, parisToday } from './dates'
import { isSchoolDay, nextSchoolDay } from './holidays'
import type { PlanningSnapshot } from './ports'
import type {
  ChildId,
  DayPlan,
  Direction,
  HolidayCalendar,
  IsoDate,
  Place,
  PlannedTrip,
  Time,
} from './types'
import { buildWeek } from './week'

/** One direction of the child's day: the trip they ride, or no carpool at all. */
export type ChildLeg =
  | {
      kind: 'ride'
      direction: Direction
      time: Time
      place: Place
      /** `null` while nobody has taken the trip. */
      driverName: string | null
      /** The exit time of an active permanence, retour only. */
      permanence: Time | null
    }
  | { kind: 'noCarpool'; direction: Direction }

/** The child's day as their screen shows it. */
export type ChildDayView =
  | { kind: 'school'; date: IsoDate; aller: ChildLeg; retour: ChildLeg }
  | { kind: 'absent'; date: IsoDate }

/** What the child's screen shows: a day, an account not linked to a child, or nothing ahead. */
export type ChildScreen =
  | { kind: 'day'; today: IsoDate; view: ChildDayView }
  | { kind: 'unlinked' }
  | { kind: 'nothing' }

export type ChildScreenInput = {
  now: Date
  childId: ChildId | null
  snapshot: PlanningSnapshot
  holidays: HolidayCalendar
}

/** How long the day stays on screen after the child's retour trip. */
const SWITCH_DELAY_MINUTES = 60

/** Adds minutes to an `HH:MM` time, without wrapping past midnight. */
function addMinutes(time: Time, minutes: number): Time {
  const [hours = 0, mins = 0] = time.split(':').map(Number)
  const total = hours * 60 + mins + minutes
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`
}

function childLeg(trips: PlannedTrip[], direction: Direction, childId: ChildId): ChildLeg {
  const trip = trips.find((candidate) => candidate.riders.includes(childId))
  if (trip === undefined) {
    return { kind: 'noCarpool', direction }
  }
  const offer = trip.offers.find((candidate) => candidate.childId === childId && candidate.active)
  return {
    kind: 'ride',
    direction,
    time: trip.time,
    place: trip.place,
    driverName: trip.status.kind === 'covered' ? trip.status.driverName : null,
    permanence: offer?.exitTime ?? null,
  }
}

/** The child's view of a planned day, or `null` when the child is not part of it. */
export function childDayView(day: DayPlan, childId: ChildId): ChildDayView | null {
  const child = day.children.find((candidate) => candidate.childId === childId)
  if (child === undefined) {
    return null
  }
  if (child.presence === 'absent') {
    return { kind: 'absent', date: day.date }
  }
  return {
    kind: 'school',
    date: day.date,
    aller: childLeg(day.aller, 'aller', childId),
    retour: childLeg(day.retour, 'retour', childId),
  }
}

/**
 * When the screen moves on to the next school day: one hour after the retour trip the child
 * rides or was taken off, or midnight (`24:00`) when there is no such trip.
 */
export function switchTime(day: DayPlan, childId: ChildId): Time {
  const trip = day.retour.find(
    (candidate) =>
      candidate.riders.includes(childId) ||
      candidate.excluded.some((exclusion) => exclusion.childId === childId),
  )
  return trip === undefined ? '24:00' : addMinutes(trip.time, SWITCH_DELAY_MINUTES)
}

/** Plans the date with the parents' engine, seen by no one, so drivers match theirs. */
function planDay(input: ChildScreenInput, today: IsoDate, date: IsoDate): DayPlan | undefined {
  const week = buildWeek({
    monday: mondayOf(date),
    today,
    ...input.snapshot,
    viewerUid: '',
    viewerCanDrive: false,
    viewerChildIds: [],
    holidays: input.holidays,
  })
  return week.days.find((day) => day.date === date)
}

/**
 * Picks the day the child sees: today until an hour after their retour trip, then the next
 * school day.
 */
export function childScreen(input: ChildScreenInput): ChildScreen {
  const { childId, holidays, now } = input
  if (childId === null) {
    return { kind: 'unlinked' }
  }
  const today = parisToday(now)
  if (isSchoolDay(holidays, today)) {
    const plan = planDay(input, today, today)
    if (plan !== undefined) {
      const view = childDayView(plan, childId)
      if (view !== null && parisTime(now) < switchTime(plan, childId)) {
        return { kind: 'day', today, view }
      }
    }
  }
  const next = nextSchoolDay(holidays, today)
  if (next === null) {
    return { kind: 'nothing' }
  }
  const plan = planDay(input, today, next)
  const view = plan === undefined ? null : childDayView(plan, childId)
  return view === null ? { kind: 'unlinked' } : { kind: 'day', today, view }
}
