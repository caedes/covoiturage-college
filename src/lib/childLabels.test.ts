import { describe, expect, it } from 'vitest'
import { absenceText, childCard, childDayHeading, childTime } from './childLabels'

describe('childTime', () => {
  it('écrit les minutes après le h', () => {
    expect(childTime('07:40')).toBe('7h40')
  })

  it('omet les minutes 00', () => {
    expect(childTime('17:00')).toBe('17h')
  })
})

describe('childDayHeading', () => {
  it("dit « Aujourd'hui » pour le jour courant", () => {
    expect(childDayHeading('2026-12-16', '2026-12-16')).toBe("Aujourd'hui, mercredi 16 décembre")
  })

  it('dit « Demain » pour le lendemain', () => {
    expect(childDayHeading('2026-12-17', '2026-12-16')).toBe('Demain, jeudi 17 décembre')
  })

  it('met une majuscule au jour quand il ouvre la phrase', () => {
    expect(childDayHeading('2027-01-04', '2026-12-18')).toBe('Lundi 4 janvier')
  })
})

describe('absenceText', () => {
  it("dit « aujourd'hui »", () => {
    expect(absenceText('2026-12-16', '2026-12-16')).toBe("Tu ne vas pas au collège aujourd'hui")
  })

  it('dit « demain »', () => {
    expect(absenceText('2026-12-17', '2026-12-16')).toBe('Tu ne vas pas au collège demain')
  })

  it('nomme le jour de la semaine sinon', () => {
    expect(absenceText('2026-12-21', '2026-12-18')).toBe('Tu ne vas pas au collège lundi')
  })
})

describe('childCard', () => {
  it("annonce le conducteur du matin et le lieu d'arrêt du bus", () => {
    expect(
      childCard({
        kind: 'ride',
        direction: 'aller',
        place: 'centre-bourg',
        time: '07:40',
        driverName: 'Paul',
        permanence: null,
      }),
    ).toEqual({
      heading: 'Le matin',
      time: '7h40',
      headline: "Paul t'emmène",
      details: ['au centre-bourg, pour le bus'],
      tone: 'default',
      driverName: 'Paul',
    })
  })

  it('dépose au collège le matin', () => {
    expect(
      childCard({
        kind: 'ride',
        direction: 'aller',
        place: 'college',
        time: '09:25',
        driverName: 'Paul',
        permanence: null,
      }).details,
    ).toEqual(['au collège'])
  })

  it('annonce que le conducteur vient chercher le soir', () => {
    expect(
      childCard({
        kind: 'ride',
        direction: 'retour',
        place: 'college',
        time: '16:00',
        driverName: 'Léa',
        permanence: null,
      }),
    ).toMatchObject({
      heading: 'Le soir',
      headline: 'Léa vient te chercher',
      details: ['au collège'],
    })
  })

  it('signale un trajet sans conducteur avec la permanence en premier', () => {
    expect(
      childCard({
        kind: 'ride',
        direction: 'retour',
        place: 'centre-bourg',
        time: '17:45',
        driverName: null,
        permanence: '17:00',
      }),
    ).toEqual({
      heading: 'Le soir',
      time: '17h45',
      headline: 'Pas encore décidé',
      tone: 'pending',
      driverName: null,
      details: [
        "Tu restes en permanence jusqu'à 17h",
        'Demande à tes parents.',
        'au centre-bourg, à la descente du bus',
      ],
    })
  })

  it("renvoie vers les parents quand il n'y a pas de covoiturage", () => {
    expect(childCard({ kind: 'noCarpool', direction: 'retour' })).toEqual({
      heading: 'Le soir',
      time: null,
      headline: 'Pas de covoiturage',
      details: ["Tes parents s'en occupent."],
      tone: 'default',
      driverName: null,
    })
  })
})
