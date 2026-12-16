import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ChildTripCard } from './ChildTripCard'

const pending = {
  heading: 'Le soir',
  time: '17h45',
  headline: 'Pas encore décidé',
  details: ['Demande à tes parents.'],
  tone: 'pending' as const,
  driverName: null,
}

describe('ChildTripCard', () => {
  it('expose une région nommée par son titre, avec l’heure', () => {
    render(<ChildTripCard {...pending} />)
    expect(screen.getByRole('region', { name: 'Le soir' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Le soir' })).toBeInTheDocument()
    expect(screen.getByText('17h45')).toBeInTheDocument()
    expect(screen.getByText('Demande à tes parents.')).toBeInTheDocument()
  })

  it('utilise les couleurs d’attention douces quand la décision est en attente', () => {
    render(<ChildTripCard {...pending} />)
    const region = screen.getByRole('region', { name: 'Le soir' })
    expect(region).toHaveClass('bg-warning', 'text-warning-foreground')
  })

  it('ne rend aucune pastille sans conducteur', () => {
    const { container } = render(<ChildTripCard {...pending} />)
    expect(container.querySelector('[aria-hidden="true"]')).toBeNull()
  })

  it('cache l’initiale du conducteur aux lecteurs d’écran', () => {
    render(<ChildTripCard {...pending} tone="default" headline="Paul t'emmène" driverName="Paul" />)
    expect(screen.getByText('P')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByText('P', { ignore: '[aria-hidden="true"]' })).toBeNull()
  })
})
