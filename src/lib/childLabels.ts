import type { ChildLeg } from '../planning/childView'
import { addDays, weekdayOf } from '../planning/dates'
import type { Direction, IsoDate, Place, Time } from '../planning/types'
import { dayLongLabel, dayNumber, month } from './planningLabels'

/** What a child sees for one direction of their day. */
export type ChildCardText = {
  heading: 'Le matin' | 'Le soir'
  /** `null` when there is no carpool to time. */
  time: string | null
  headline: string
  details: string[]
  tone: 'default' | 'pending'
  driverName: string | null
}

/** "7h40", "17h": a time as a child reads it, with the `00` minutes omitted. */
export function childTime(time: Time): string {
  const [hours, minutes] = time.split(':')
  return `${Number(hours)}h${minutes === '00' ? '' : minutes}`
}

const WEEKDAY_FALLBACK = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: 'UTC' })

/** The lowercase weekday name, also for the weekend days `weekdayOf` does not know. */
function weekdayName(date: IsoDate): string {
  const weekday = weekdayOf(date)
  return weekday ? dayLongLabel(weekday) : WEEKDAY_FALLBACK.format(new Date(`${date}T00:00:00Z`))
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** "Aujourd'hui, mercredi 16 décembre", "Demain, jeudi 17 décembre", or "Lundi 4 janvier". */
export function childDayHeading(date: IsoDate, today: IsoDate): string {
  const full = `${weekdayName(date)} ${dayNumber(date)} ${month(date)}`
  if (date === today) {
    return `Aujourd'hui, ${full}`
  }
  return date === addDays(today, 1) ? `Demain, ${full}` : capitalize(full)
}

/** Tells the child they do not go to school that day. */
export function absenceText(date: IsoDate, today: IsoDate): string {
  const when =
    date === today ? "aujourd'hui" : date === addDays(today, 1) ? 'demain' : weekdayName(date)
  return `Tu ne vas pas au collège ${when}`
}

function placeText(direction: Direction, place: Place): string {
  if (place === 'college') {
    return 'au collège'
  }
  return direction === 'aller'
    ? 'au centre-bourg, pour le bus'
    : 'au centre-bourg, à la descente du bus'
}

/** The card of one direction: permanence first, then the ask to the parents, then the place. */
export function childCard(leg: ChildLeg): ChildCardText {
  const heading = leg.direction === 'aller' ? 'Le matin' : 'Le soir'
  if (leg.kind === 'noCarpool') {
    return {
      heading,
      time: null,
      headline: 'Pas de covoiturage',
      details: ["Tes parents s'en occupent."],
      tone: 'default',
      driverName: null,
    }
  }
  const details: string[] = []
  if (leg.permanence) {
    details.push(`Tu restes en permanence jusqu'à ${childTime(leg.permanence)}`)
  }
  if (leg.driverName === null) {
    details.push('Demande à tes parents.')
  }
  details.push(placeText(leg.direction, leg.place))
  return {
    heading,
    time: childTime(leg.time),
    headline:
      leg.driverName === null
        ? 'Pas encore décidé'
        : leg.direction === 'aller'
          ? `${leg.driverName} t'emmène`
          : `${leg.driverName} vient te chercher`,
    details,
    tone: leg.driverName === null ? 'pending' : 'default',
    driverName: leg.driverName,
  }
}
