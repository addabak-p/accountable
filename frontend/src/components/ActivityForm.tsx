// Log or edit an activity (R31): type, description, happened at (default
// now) and an optional follow-up date. It belongs to a contact or a deal.
import { zodResolver } from '@hookform/resolvers/zod'
import { format } from 'date-fns'
import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useSaveActivity } from '../api/hooks'
import type { ActivityInput, ActivityType } from '../api/types'
import { applyApiErrors, LIMITS } from '../lib/forms'
import { Dialog } from './Dialog'
import { Field, FormButtons } from './Field'
import { toast } from './Toast'

export const ACTIVITY_TYPES: { key: ActivityType; name: string }[] = [
  { key: 'note', name: 'Note' },
  { key: 'call', name: 'Call' },
  { key: 'email', name: 'Email' },
]

const schema = z.object({
  type: z.enum(['note', 'call', 'email']),
  description: z
    .string()
    .trim()
    .min(1, 'Required')
    .max(LIMITS.long, `Use ${LIMITS.long.toLocaleString('en-US')} characters or fewer`),
  happened_at: z.string().min(1, 'Required'),
  follow_up_date: z.string(),
  done: z.boolean(),
})
type Values = z.infer<typeof schema>

/** The activity being edited: what the timeline knows about it. */
export interface EditableActivity {
  id: number
  type: ActivityType
  description: string
  at: string
  follow_up_date: string | null
  done: boolean
  contact_id: number | null
  deal_id: number | null
}

export interface ActivityFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** For a new activity: what it is logged on. */
  target?: { contact_id: number } | { deal_id: number }
  activity?: EditableActivity | null
}

/** "2026-12-14T14:24:00" → "2026-12-14T14:24", the value a datetime-local input takes. */
const toLocalInput = (iso: string) => iso.slice(0, 16)

export function ActivityForm(props: ActivityFormProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange} title={props.activity ? 'Edit activity' : 'Log activity'}>
      {props.open ? <ActivityFormBody {...props} /> : null}
    </Dialog>
  )
}

function ActivityFormBody({ onOpenChange, target, activity }: ActivityFormProps) {
  const id = useId()
  const save = useSaveActivity()
  const {
    register,
    handleSubmit,
    setError,
    getFieldState,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: activity?.type ?? 'note',
      description: activity?.description ?? '',
      happened_at: activity ? toLocalInput(activity.at) : format(new Date(), "yyyy-MM-dd'T'HH:mm"),
      follow_up_date: activity?.follow_up_date ?? '',
      done: activity?.done ?? false,
    },
  })

  // The time field shows minutes only. If it wasn't changed, keep the exact time
  // (to the second): an edit, or a new activity logged at the server's "now",
  // must not move below something done a few seconds earlier in the same minute.
  const happenedAt = (typed: string) => {
    if (getFieldState('happened_at').isDirty) return `${typed}:00`
    return activity ? activity.at : null
  }

  const onSubmit = handleSubmit(async (values) => {
    const link = activity ? { contact_id: activity.contact_id, deal_id: activity.deal_id } : target!
    const data: ActivityInput = {
      ...link,
      type: values.type,
      description: values.description.trim(),
      happened_at: happenedAt(values.happened_at),
      follow_up_date: values.follow_up_date || null,
      done: values.done,
    }
    try {
      await save.mutateAsync({ id: activity?.id, data })
      toast.info(activity ? 'Saved the activity' : 'Logged the activity')
      onOpenChange(false)
    } catch (error) {
      applyApiErrors(error, setError, {
        type: 'type',
        description: 'description',
        happened_at: 'happened_at',
        follow_up_date: 'follow_up_date',
        done: 'done',
      })
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate>
      <fieldset className="field type-choice">
        <legend className="label">Type</legend>
        <div className="segmented">
          {ACTIVITY_TYPES.map((t) => (
            <label key={t.key}>
              <input type="radio" value={t.key} {...register('type')} />
              <span>{t.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field id={`${id}-description`} label="Description" error={errors.description?.message}>
        <textarea {...register('description')} />
      </Field>
      <div className="field-row">
        <Field id={`${id}-at`} label="Happened at" error={errors.happened_at?.message}>
          <input type="datetime-local" className="mono" {...register('happened_at')} />
        </Field>
        <Field id={`${id}-follow`} label="Follow-up date" optional error={errors.follow_up_date?.message}>
          <input type="date" className="mono" {...register('follow_up_date')} />
        </Field>
      </div>
      {activity ? (
        <label className="check">
          <input type="checkbox" {...register('done')} /> Follow-up done
        </label>
      ) : null}
      <FormButtons submitLabel={activity ? 'Save activity' : 'Log activity'} busy={save.isPending} onCancel={() => onOpenChange(false)} />
    </form>
  )
}
