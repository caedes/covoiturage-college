import { releaseUrl } from '@/lib/version'

type AppTitleProps = {
  title: string
  version: string
  as?: 'h1' | 'p'
}

/**
 * The page's single `h1`, followed by the app version linking to its release notes. The link sits
 * outside the heading so screen readers keep announcing the bare title; its padding, offset by a
 * negative margin, gives a finger-sized hit area without moving the baseline. With `as="p"` the
 * title keeps its look but is not a heading, for pages whose `h1` is something else.
 */
export function AppTitle({ title, version, as: Title = 'h1' }: AppTitleProps) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <Title className="font-heading text-3xl font-semibold leading-tight">{title}</Title>
      <a
        href={releaseUrl(version)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Notes de la version ${version} (nouvel onglet)`}
        className="-my-3 rounded-sm py-3 text-sm text-muted-foreground underline-offset-4 hover:underline focus-visible:underline"
      >
        v{version}
      </a>
    </div>
  )
}
