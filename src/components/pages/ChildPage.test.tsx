import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DateRange } from '../../planning/ports'
import { member } from '../../test/fakeAuth'
import { failingPlanning, planning, recoveringPlanning } from '../../test/fakePlanning'
import { carpool, childDay } from '../../test/planningFixtures'
import { renderRoute } from '../../test/renderRoute'

const WEDNESDAY = '2026-09-30'

const child = member({
  role: 'child',
  childId: 'basile',
  childIds: [],
  firstName: 'Basile',
  email: 'basile@exemple.fr',
})

function region(name: string) {
  return screen.getByRole('region', { name })
}

describe('ChildPage', () => {
  it('expose un unique h1 « Salut Basile ! », les landmarks et les deux cartes', async () => {
    const user = userEvent.setup()
    await renderRoute('/', { auth: child })
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1, name: 'Salut Basile !' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    const navigation = screen.getByRole('navigation')
    expect(region('Le matin')).toBeInTheDocument()
    expect(region('Le soir')).toBeInTheDocument()
    await user.tab()
    expect(screen.getByRole('link', { name: 'Aller au contenu' })).toHaveFocus()
    await user.tab()
    expect(navigation).toContainElement(document.activeElement as HTMLElement)
  })

  it('affiche le conducteur, l’heure et le lieu', async () => {
    const aller = carpool({
      date: WEDNESDAY,
      direction: 'aller',
      place: 'centre-bourg',
      time: '07:40',
    })
    await renderRoute('/', {
      auth: child,
      planning: planning({ carpools: [aller] }),
      now: new Date('2026-09-30T04:00:00Z'),
    })
    expect(screen.getByText("Aujourd'hui, mercredi 30 septembre")).toBeInTheDocument()
    const morning = region('Le matin')
    expect(within(morning).getByText('7h40')).toBeInTheDocument()
    expect(within(morning).getByText("Paul t'emmène")).toBeInTheDocument()
    expect(within(morning).getByText('au centre-bourg, pour le bus')).toBeInTheDocument()
  })

  it('dit « Pas encore décidé » sans alarmer', async () => {
    await renderRoute('/', { auth: child })
    const evening = region('Le soir')
    expect(within(evening).getByText('Pas encore décidé')).toBeInTheDocument()
    expect(within(evening).getByText('Demande à tes parents.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('affiche « Tu ne vas pas au collège demain »', async () => {
    await renderRoute('/', {
      auth: child,
      planning: planning({
        childDays: [childDay({ date: '2026-10-01', childId: 'basile', presence: 'absent' })],
      }),
      now: new Date('2026-09-30T12:15:00Z'),
    })
    expect(screen.getByText('Tu ne vas pas au collège demain')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Le matin' })).toBeNull()
  })

  it('affiche un compte non relié', async () => {
    await renderRoute('/', {
      auth: member({
        role: 'child',
        childId: null,
        childIds: [],
        firstName: 'Basile',
        email: 'basile@exemple.fr',
      }),
    })
    expect(
      screen.getByText(
        "Ton compte n'est pas encore relié à ton emploi du temps. Préviens tes parents.",
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Salut Basile !' })).toBeInTheDocument()
  })

  it('annonce un échec et permet de réessayer', async () => {
    const user = userEvent.setup()
    const refused = failingPlanning()
    await renderRoute('/', { auth: child, planning: refused })
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Impossible de charger tes trajets. Vérifie ta connexion internet, puis réessaie.',
    )
    await user.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(refused.subscribeCalls()).toBe(2)
  })

  it('rétablit les trajets après un « Réessayer » réussi', async () => {
    const user = userEvent.setup()
    await renderRoute('/', { auth: child, planning: recoveringPlanning() })
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(region('Le matin')).toBeInTheDocument()
    expect(region('Le soir')).toBeInTheDocument()
  })

  it('n’affiche ni onglets de semaine ni action', async () => {
    await renderRoute('/', { auth: child })
    expect(screen.queryByRole('tab')).toBeNull()
    expect(screen.queryByRole('button', { name: /Je prends/ })).toBeNull()
  })

  it('passe au lendemain quand l’heure de bascule passe, sans rechargement', async () => {
    let current = new Date('2026-09-30T12:10:00Z')
    await renderRoute('/', { auth: child, now: () => current })
    expect(screen.getByText("Aujourd'hui, mercredi 30 septembre")).toBeInTheDocument()
    current = new Date('2026-09-30T12:20:00Z')
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(screen.getByText('Demain, jeudi 1 octobre')).toBeInTheDocument()
  })

  it('affiche un trajet pris pendant que l’enfant regarde', async () => {
    const scenario = planning()
    await renderRoute('/', {
      auth: child,
      planning: scenario,
      now: new Date('2026-09-30T04:00:00Z'),
    })
    expect(within(region('Le matin')).getByText('Pas encore décidé')).toBeInTheDocument()
    await act(async () => {
      await scenario.repository.take(
        { date: WEDNESDAY, direction: 'aller', place: 'centre-bourg', time: '07:40' },
        { uid: 'uid-paul', firstName: 'Paul' },
      )
    })
    expect(within(region('Le matin')).getByText("Paul t'emmène")).toBeInTheDocument()
  })

  it('lit les quinze prochains jours', async () => {
    const scenario = planning()
    const ranges: DateRange[] = []
    const subscribe = scenario.repository.subscribe.bind(scenario.repository)
    scenario.repository.subscribe = (range, listener, onError) => {
      ranges.push(range)
      return subscribe(range, listener, onError)
    }
    await renderRoute('/', { auth: child, planning: scenario })
    expect(ranges).toContainEqual({ from: '2026-09-30', to: '2026-10-15' })
  })

  describe("« Aujourd'hui »", () => {
    beforeEach(() => {
      vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    })

    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('reste sur l’écran enfant en suivant « Aujourd’hui »', async () => {
      const user = userEvent.setup()
      await renderRoute('/', { auth: child })
      await user.click(screen.getByRole('link', { name: "Aujourd'hui" }))
      expect(screen.getByRole('heading', { level: 1, name: 'Salut Basile !' })).toBeInTheDocument()
    })
  })
})
