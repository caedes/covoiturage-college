import { useId } from 'react'
import { cn } from '@/lib/utils'

type ChildTripCardProps = {
  heading: string
  time: string | null
  headline: string
  details: string[]
  tone: 'default' | 'pending'
  driverName: string | null
}

/**
 * One trip of the child screen: a very large time, who drives, then the practical details. The
 * pending tone uses the soft warning colours, never the destructive ones.
 */
export function ChildTripCard({
  heading,
  time,
  headline,
  details,
  tone,
  driverName,
}: ChildTripCardProps) {
  const headingId = useId()
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'flex flex-col gap-2 rounded-2xl p-4',
        tone === 'pending' ? 'bg-warning text-warning-foreground' : 'bg-card',
      )}
    >
      <h2 id={headingId} className="text-sm font-semibold uppercase tracking-wide">
        {heading}
      </h2>
      {time !== null && <p className="font-heading text-4xl font-semibold leading-tight">{time}</p>}
      <div className="flex items-center gap-3">
        {driverName !== null && (
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-muted font-heading text-lg font-semibold text-foreground"
          >
            {driverName.charAt(0).toUpperCase()}
          </span>
        )}
        <p className="text-xl font-semibold">{headline}</p>
      </div>
      {details.map((detail) => (
        <p key={detail} className="text-muted-foreground">
          {detail}
        </p>
      ))}
    </section>
  )
}
