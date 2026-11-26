import type { PropsWithChildren } from 'react'
import { EmptyState } from './Feedback'
export function WorkflowPending({ children }: PropsWithChildren) {
  return (
    <EmptyState title="Workflow not yet implemented">
      {children} This foundation does not load or modify backend records.
    </EmptyState>
  )
}
