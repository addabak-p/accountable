// Phase 3: the board's header. The board itself comes in Phase 5.
import { EmptyState } from '../../components/EmptyState'
import { PageHeader } from '../../components/PageHeader'

export function PipelinePage() {
  return (
    <>
      <PageHeader title="Pipeline" sub="Drag a card to change its stage, or use its menu." />
      <EmptyState large>The board is not built yet.</EmptyState>
    </>
  )
}
