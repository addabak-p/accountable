// Delete dialogs for organizations, contacts and deals (R17–R20). Each asks
// the API what else will happen before the Delete button is enabled. If that
// check fails, nothing can be deleted until it works (R17).
import { useQuery } from '@tanstack/react-query'
import {
  fetchContactDeleteCheck,
  fetchDealDeleteCheck,
  fetchOrganizationDeleteCheck,
  useDeleteContact,
  useDeleteDeal,
  useDeleteOrganization,
} from '../../api/hooks'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { toast } from '../../components/Toast'
import { contactDeleteLines, dealDeleteLines, organizationDeleteLines } from './deleteText'

export interface DeleteTarget {
  id: number
  name: string
}

interface Props {
  target: DeleteTarget | null
  onClose: () => void
  /** After the delete, such as leaving the deleted record's page. */
  onDeleted?: () => void
}

function DeleteDialog<T>({
  target,
  onClose,
  onDeleted,
  kind,
  check,
  lines,
  remove,
}: Props & {
  kind: 'organization' | 'contact' | 'deal'
  check: (id: number) => Promise<T>
  lines: (check: T) => string[]
  remove: (id: number) => Promise<unknown>
}) {
  const facts = useQuery({
    queryKey: ['delete-check', kind, target?.id],
    queryFn: () => check(target!.id),
    enabled: target !== null,
    gcTime: 0,
    staleTime: 0,
  })
  const unchecked = facts.isError && !facts.data
  return (
    <ConfirmDialog
      open={target !== null}
      onOpenChange={(open) => !open && onClose()}
      title={target ? `Delete ${target.name}?` : 'Delete?'}
      loading={facts.isPending}
      blocked={!facts.data}
      lines={
        facts.data
          ? lines(facts.data)
          : unchecked
            ? [`Couldn't check what else would be deleted. ${facts.error.message}`]
            : []
      }
      confirmLabel={`Delete ${kind}`}
      danger
      onConfirm={async () => {
        await remove(target!.id)
        toast.info(`Deleted ${target!.name}`)
        onDeleted?.()
      }}
    >
      {unchecked ? (
        <button type="button" className="btn quiet small" onClick={() => void facts.refetch()}>
          Try again
        </button>
      ) : null}
    </ConfirmDialog>
  )
}

export function DeleteOrganizationDialog(props: Props) {
  const remove = useDeleteOrganization()
  return (
    <DeleteDialog
      {...props}
      kind="organization"
      check={fetchOrganizationDeleteCheck}
      lines={organizationDeleteLines}
      remove={remove.mutateAsync}
    />
  )
}

export function DeleteContactDialog(props: Props) {
  const remove = useDeleteContact()
  return (
    <DeleteDialog
      {...props}
      kind="contact"
      check={fetchContactDeleteCheck}
      lines={contactDeleteLines}
      remove={remove.mutateAsync}
    />
  )
}

export function DeleteDealDialog(props: Props) {
  const remove = useDeleteDeal()
  return (
    <DeleteDialog
      {...props}
      kind="deal"
      check={fetchDealDeleteCheck}
      lines={dealDeleteLines}
      remove={remove.mutateAsync}
    />
  )
}
