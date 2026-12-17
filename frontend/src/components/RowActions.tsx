import { Icon } from './Icon'

/** Edit and Delete on a table row (R23): named for the row, so a screen reader hears "Edit Northwind Traders". */
export function RowActions({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <>
      <button type="button" className="icon-btn" aria-label={`Edit ${name}`} title="Edit" onClick={onEdit}>
        <Icon name="edit" size={16} />
      </button>
      <button type="button" className="icon-btn" aria-label={`Delete ${name}`} title="Delete" onClick={onDelete}>
        <Icon name="trash" size={16} />
      </button>
    </>
  )
}
