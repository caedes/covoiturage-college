import type { ReactNode } from 'react'
import { APP_VERSION } from '@/lib/version'
import { AppTitle } from '../molecules/AppTitle'

type ChildTemplateProps = {
  greeting: string
  dayLabel: string | null
  children: ReactNode
}

/** The read-only child screen: app title, greeting as the page's `h1`, the day shown, then cards. */
export function ChildTemplate({ greeting, dayLabel, children }: ChildTemplateProps) {
  return (
    <>
      <AppTitle as="p" title="Covoiturage" version={APP_VERSION} />
      <h1 className="mt-3 font-heading text-3xl font-semibold leading-tight">{greeting}</h1>
      {dayLabel !== null && <p className="text-muted-foreground">{dayLabel}</p>}
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </>
  )
}
