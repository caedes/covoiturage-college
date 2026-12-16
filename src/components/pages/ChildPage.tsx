import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { absenceText, childCard, childDayHeading } from '../../lib/childLabels'
import { childScreen } from '../../planning/childView'
import { addDays, parisToday } from '../../planning/dates'
import { ZONE_A_2026_2027 } from '../../planning/holidays'
import type { ChildId } from '../../planning/types'
import { Button } from '../atoms/ui/button'
import { ChildNotice } from '../molecules/ChildNotice'
import { ChildTripCard } from '../organisms/ChildTripCard'
import { ChildTemplate } from '../templates/ChildTemplate'
import { usePlanningContext } from './PlanningContext'
import { usePlanning } from './usePlanning'

type ChildPageProps = {
  /** `null` for a child account not yet linked to a child of the timetable. */
  childId: ChildId | null
  firstName: string
}

const UNLINKED = "Ton compte n'est pas encore relié à ton emploi du temps. Préviens tes parents."
const NOTHING = "Pas de trajet prévu pour l'instant."

/** The read-only screen of a child account at `/`: the day to come, morning and evening. */
export function ChildPage({ childId, firstName }: ChildPageProps) {
  const { now } = usePlanningContext()
  const [instant, setInstant] = useState(() => now())
  const today = parisToday(instant)
  const range = useMemo(() => ({ from: today, to: addDays(today, 15) }), [today])
  const { load, retry } = usePlanning(range)
  const location = useLocation()
  const handledKey = useRef(location.key)
  const greeting = `Salut ${firstName} !`

  /**
   * Keeps the shown day true while the page stays open: every minute, on tab focus and on return
   * from another app. The switch to the next day depends on the time, not only on the date.
   */
  useEffect(() => {
    function tick() {
      setInstant(now())
    }
    function onVisibilityChange() {
      if (document.visibilityState === 'visible') {
        tick()
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', tick)
    const interval = setInterval(tick, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('focus', tick)
      clearInterval(interval)
    }
  }, [now])

  /** « Aujourd'hui » links to `/`: following it reads the clock afresh and scrolls to the top. */
  useEffect(() => {
    if (location.key === handledKey.current) {
      return
    }
    handledKey.current = location.key
    setInstant(now())
    window.scrollTo({ top: 0 })
  }, [location.key, now])

  if (load.status === 'loading') {
    return (
      <ChildTemplate greeting={greeting} dayLabel={null}>
        <p role="status" className="text-muted-foreground">
          Chargement de tes trajets…
        </p>
      </ChildTemplate>
    )
  }

  if (load.status === 'error') {
    return (
      <ChildTemplate greeting={greeting} dayLabel={null}>
        <p role="alert" className="text-destructive">
          Impossible de charger tes trajets. Vérifie ta connexion internet, puis réessaie.
        </p>
        <Button type="button" className="self-start" onClick={retry}>
          Réessayer
        </Button>
      </ChildTemplate>
    )
  }

  const screen = childScreen({
    now: instant,
    childId,
    snapshot: load.snapshot,
    holidays: ZONE_A_2026_2027,
  })

  if (screen.kind !== 'day') {
    return (
      <ChildTemplate greeting={greeting} dayLabel={null}>
        <ChildNotice text={screen.kind === 'unlinked' ? UNLINKED : NOTHING} />
      </ChildTemplate>
    )
  }

  const { view } = screen
  return (
    <ChildTemplate greeting={greeting} dayLabel={childDayHeading(view.date, screen.today)}>
      {view.kind === 'absent' ? (
        <ChildNotice text={absenceText(view.date, screen.today)} />
      ) : (
        <>
          <ChildTripCard {...childCard(view.aller)} />
          <ChildTripCard {...childCard(view.retour)} />
        </>
      )}
    </ChildTemplate>
  )
}
