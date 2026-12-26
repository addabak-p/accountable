// Log or edit an activity (R31): type, description, happened at (default
// now) and an optional follow-up date. It belongs to a contact or a deal: the
// record page passes it in; from the dashboard, a "Log it on" picker asks.
import { zodResolver } from '@hookform/resolvers/zod'
import { format } from 'date-fns'
import { useId, useMemo } from 'react'
import { Controller, useForm, type Control } from 'react-hook-form'
import { z } from 'zod'
import { useContacts, useDeals, useSaveActivity } from '../api/hooks'
import type { ActivityInput, ActivityType } from '../api/types'
import { applyApiErrors, LIMITS } from '../lib/forms'
import { Dialog } from './Dialog'
import { describedBy, errorId, Field, FormButtons } from './Field'
import { SearchableSelect, type SelectOption } from './SearchableSelect'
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
  /** What a dashboard activity is logged on: a deal id, or a contact id made negative. */
  on: z.number().nullable(),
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
  /** For a new activity: what it is logged on. Leave it out to choose in the form. */
  target?: { contact_id: number } | { deal_id: number }
  activity?: EditableActivity | null
}

/** "2026-12-14T14:24:00" → "2026-12-14T14:24", the value a datetime-local input takes. */
const toLocalInput = (iso: string) => iso.slice(0, 16)

export function ActivityForm(props: ActivityFormProps) {
  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={props.activity ? 'Edit activity' : 'Log activity'}
    >
      {props.open ? <ActivityFormBody {...props} /> : null}
    </Dialog>
  )
}

const startingValues = (activity: EditableActivity | null | undefined): Values =>
  activity
    ? {
        type: activity.type,
        description: activity.description,
        happened_at: toLocalInput(activity.at),
        follow_up_date: activity.follow_up_date ?? '',
        done: activity.done,
        on: null,
      }
    : {
        type: 'note',
        description: '',
        happened_at: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
        follow_up_date: '',
        done: false,
        on: null,
      }

/** The picker's value as a link: contacts are negative ids. */
const linkFrom = (on: number) => (on > 0 ? { deal_id: on } : { contact_id: -on })

function ActivityFormBody({ onOpenChange, target, activity }: ActivityFormProps) {
  const id = useId()
  const save = useSaveActivity()
  const {
    register,
    handleSubmit,
    setError,
    getFieldState,
    control,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: startingValues(activity),
  })
  const choosing = !activity && !target

  // The time field shows minutes only. If it wasn't changed, keep the exact time
  // (to the second): an edit, or a new activity logged at the server's "now",
  // must not move below something done a few seconds earlier in the same minute.
  const happenedAt = (typed: string) => {
    if (getFieldState('happened_at').isDirty) return `${typed}:00`
    return activity ? activity.at : null
  }

  /** What the activity is on; null when that still has to be chosen. */
  const linkFor = (on: number | null) => {
    if (activity) return { contact_id: activity.contact_id, deal_id: activity.deal_id }
    return target ?? (on === null ? null : linkFrom(on))
  }

  const onSubmit = handleSubmit(async (values) => {
    const link = linkFor(values.on)
    if (!link) {
      setError('on', { message: 'Choose a deal or a contact' })
      return
    }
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
        contact_id: 'on',
        deal_id: 'on',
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
      {choosing ? <LinkField id={`${id}-on`} control={control} error={errors.on?.message} /> : null}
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
      <FormButtons
        submitLabel={activity ? 'Save activity' : 'Log activity'}
        busy={save.isPending}
        onCancel={() => onOpenChange(false)}
      />
    </form>
  )
}

function LinkField({ id, control, error }: { id: string; control: Control<Values>; error?: string }) {
  return (
    <div className="field">
      <label htmlFor={id}>Log it on</label>
      <Controller
        control={control}
        name="on"
        render={({ field }) => (
          <LinkPicker id={id} value={field.value} onChange={field.onChange} onBlur={field.onBlur} error={error} />
        )}
      />
      {error ? (
        <span className="error" id={errorId(id)}>
          {error}
        </span>
      ) : null}
    </div>
  )
}

/** Deals and contacts in one picker. Contacts get negative values so the two kinds of id can't collide. */
function LinkPicker({
  id,
  value,
  onChange,
  onBlur,
  error,
}: {
  id: string
  value: number | null
  onChange: (value: number | null) => void
  onBlur: () => void
  error?: string
}) {
  const deals = useDeals()
  const contacts = useContacts()
  const options = useMemo<SelectOption[]>(
    () => [
      ...(deals.data ?? []).map((d) => ({ value: d.id, label: d.name, hint: d.organization_name, group: 'Deals' })),
      ...(contacts.data ?? []).map((c) => ({
        value: -c.id,
        label: c.name,
        hint: c.organization_name,
        group: 'Contacts',
      })),
    ],
    [deals.data, contacts.data],
  )
  return (
    <SearchableSelect
      id={id}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      options={options}
      placeholder="Choose a deal or a contact"
      clearLabel="Clear the deal or contact"
      invalid={Boolean(error)}
      describedBy={describedBy(id, { error })}
    />
  )
}
