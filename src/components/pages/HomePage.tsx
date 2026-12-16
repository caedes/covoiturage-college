import { useAuth } from '../../auth/useAuth'
import { ChildPage } from './ChildPage'
import { PlanningPage } from './PlanningPage'

/** `/`: a child account gets its own read-only screen, every other member the planning. */
export function HomePage() {
  const { state } = useAuth()
  if (state.status === 'member' && state.member.role === 'child') {
    return <ChildPage childId={state.member.childId} firstName={state.member.firstName} />
  }
  return <PlanningPage />
}
