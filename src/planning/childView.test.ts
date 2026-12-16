import { describe, expect, it } from 'vitest'
import { carpool, childDay, timetable } from '../test/planningFixtures'
import { childScreen } from './childView'
import { ZONE_A_2026_2027 } from './holidays'
import type { Carpool, ChildDay, ChildId, HolidayCalendar } from './types'

type ScreenOptions = {
  childId?: ChildId | null
  carpools?: Carpool[]
  childDays?: ChildDay[]
  holidays?: HolidayCalendar
}

function screen(now: string, options: ScreenOptions = {}) {
  return childScreen({
    now: new Date(now),
    childId: options.childId === undefined ? 'basile' : options.childId,
    snapshot: {
      timetables: [timetable()],
      carpools: options.carpools ?? [],
      childDays: options.childDays ?? [],
    },
    holidays: options.holidays ?? ZONE_A_2026_2027,
  })
}

function view(now: string, options: ScreenOptions = {}) {
  const result = screen(now, options)
  if (result.kind !== 'day') {
    throw new Error(`écran inattendu : ${result.kind}`)
  }
  return result.view
}

describe('childScreen', () => {
  it('montre aujourd’hui jusqu’à une heure après le trajet retour', () => {
    expect(view('2026-09-30T12:14:00Z').date).toBe('2026-09-30')
    expect(view('2026-09-30T12:15:00Z').date).toBe('2026-10-01')
  })

  it('passe du vendredi soir au lundi', () => {
    expect(view('2026-10-02T14:59:00Z').date).toBe('2026-10-02')
    expect(view('2026-10-02T15:00:00Z').date).toBe('2026-10-05')
  })

  it('montre le lundi pendant le week-end', () => {
    expect(view('2026-10-03T08:00:00Z').date).toBe('2026-10-05')
  })

  it('montre la rentrée pendant les vacances', () => {
    expect(view('2026-10-16T16:00:00Z').date).toBe('2026-11-02')
  })

  it('garde le jour d’absence affiché', () => {
    const childDays = [childDay({ date: '2026-09-30', childId: 'basile', presence: 'absent' })]
    expect(view('2026-09-30T08:00:00Z', { childDays })).toEqual({
      kind: 'absent',
      date: '2026-09-30',
    })
    expect(view('2026-09-30T12:15:00Z', { childDays }).date).toBe('2026-10-01')
  })

  it('montre chaque jour d’une absence de plusieurs jours', () => {
    const childDays = [
      childDay({ date: '2026-10-01', childId: 'basile', presence: 'absent' }),
      childDay({ date: '2026-10-02', childId: 'basile', presence: 'absent' }),
    ]
    expect(view('2026-09-30T12:15:00Z', { childDays })).toEqual({
      kind: 'absent',
      date: '2026-10-01',
    })
    expect(view('2026-10-01T16:45:00Z', { childDays })).toEqual({
      kind: 'absent',
      date: '2026-10-02',
    })
  })

  it('montre un lundi d’absence dès le vendredi soir', () => {
    const childDays = [childDay({ date: '2026-10-05', childId: 'basile', presence: 'absent' })]
    expect(view('2026-10-02T15:30:00Z', { childDays })).toEqual({
      kind: 'absent',
      date: '2026-10-05',
    })
  })

  it('reste sur la journée quand le retour est retiré', () => {
    const childDays = [childDay({ date: '2026-10-01', childId: 'basile', skipped: ['retour'] })]
    const evening = view('2026-10-01T16:00:00Z', { childDays })
    expect(evening.date).toBe('2026-10-01')
    expect(evening.kind === 'school' && evening.retour.kind).toBe('noCarpool')
    expect(view('2026-10-01T16:45:00Z', { childDays }).date).toBe('2026-10-02')
  })

  it('suit la permanence jusqu’au bus du soir', () => {
    const childDays = [childDay({ date: '2026-10-02', childId: 'basile', permanence: '17:00' })]
    const friday = view('2026-10-02T16:30:00Z', { childDays })
    expect(friday.kind === 'school' && friday.retour).toEqual({
      kind: 'ride',
      direction: 'retour',
      place: 'centre-bourg',
      time: '17:45',
      permanence: '17:00',
      driverName: null,
    })
  })

  it('donne le conducteur du trajet', () => {
    const carpools = [
      carpool({ date: '2026-09-30', direction: 'aller', place: 'centre-bourg', time: '07:40' }),
    ]
    const wednesday = view('2026-09-30T04:00:00Z', { carpools })
    if (wednesday.kind !== 'school') {
      throw new Error('jour de classe attendu')
    }
    expect(wednesday.aller).toEqual({
      kind: 'ride',
      direction: 'aller',
      driverName: 'Paul',
      time: '07:40',
      place: 'centre-bourg',
      permanence: null,
    })
    expect(wednesday.retour.kind === 'ride' && wednesday.retour.driverName).toBeNull()
  })

  it('signale un compte non relié', () => {
    expect(screen('2026-09-30T08:00:00Z', { childId: null })).toEqual({ kind: 'unlinked' })
    expect(screen('2026-09-30T08:00:00Z', { childId: 'inconnu' })).toEqual({ kind: 'unlinked' })
  })

  it('ne trouve aucun jour au-delà de l’horizon', () => {
    const holidays = { periods: [{ from: '2026-09-01', until: '2027-09-01' }], publicHolidays: [] }
    expect(screen('2026-09-30T08:00:00Z', { holidays })).toEqual({ kind: 'nothing' })
  })
})
