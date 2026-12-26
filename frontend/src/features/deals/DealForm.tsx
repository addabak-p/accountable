// Add or edit a deal (R8, R9, R11, R15, R37, concern 4).
// - It needs an organization, a main contact or both.
// - Choosing an organization lists its contacts first in the main contact picker.
// - The probability follows the stage unless you change it yourself: the form
//   sends a probability only when you've edited it, otherwise null ("follow the stage").
// - Moving a Won or Lost deal back to an open stage asks first (the reopen dialog).
import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useMemo, useState } from 'react'
import { Controller, useForm, useWatch, type Control } from 'react-hook-form'
import { z } from 'zod'
import { ApiError } from '../../api/client'
import { useContacts, useOrganizations, useSaveDeal } from '../../api/hooks'
import type { Contact, Deal, DealInput } from '../../api/types'
import { Dialog } from '../../components/Dialog'
import { describedBy, errorId, Field, FormButtons } from '../../components/Field'
import { SearchableSelect, type SelectOption } from '../../components/SearchableSelect'
import { toast } from '../../components/Toast'
import { applyApiErrors, centsToText, moneyText, parseMoney, requiredName } from '../../lib/forms'
import { isOpenStage, stage as stageInfo, STAGES, type StageKey } from '../../lib/stages'
import { isReopen } from '../pipeline/board'
import { ReopenDialog, type ReopenRequest } from './ReopenDialog'

export const NEEDS_LINK = 'Choose an organization or a main contact'

const schema = z
  .object({
    name: requiredName,
    organization_id: z.number().nullable(),
    main_contact_id: z.number().nullable(),
    stage: z.enum(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']),
    value: moneyText,
    probability: z
      .string()
      .trim()
      .refine((v) => v === '' || (/^\d+$/.test(v) && Number(v) <= 100), 'Enter a whole number from 0 to 100'),
    close_date: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.organization_id === null && v.main_contact_id === null) {
      ctx.addIssue({ code: 'custom', path: ['organization_id'], message: NEEDS_LINK })
    }
  })
type Values = z.infer<typeof schema>

/** Concern 4: the chosen organization's contacts first, then everyone else. */
export function contactOptions(
  contacts: readonly Contact[],
  organizationId: number | null,
  organizationName?: string | null,
): SelectOption[] {
  const option = (c: Contact, group?: string): SelectOption => ({
    value: c.id,
    label: c.name,
    hint: c.organization_name,
    group,
  })
  if (organizationId === null) return contacts.map((c) => option(c))
  const theirs = contacts.filter((c) => c.organization_id === organizationId)
  const others = contacts.filter((c) => c.organization_id !== organizationId)
  const heading = organizationName ?? 'This organization'
  return [...theirs.map((c) => option(c, heading)), ...others.map((c) => option(c, 'Other contacts'))]
}

export interface DealFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  deal?: Deal | null
  /** For a new deal: starting values, such as the organization on its page. */
  defaults?: { stage?: StageKey; organization_id?: number | null; main_contact_id?: number | null }
  onSaved?: (saved: Deal) => void
}

export function DealForm(props: DealFormProps) {
  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={props.deal ? `Edit ${props.deal.name}` : 'Add deal'}
      wide
    >
      {props.open ? <DealFormBody {...props} /> : null}
    </Dialog>
  )
}

const startingValues = (deal: Deal | null | undefined, defaults: DealFormProps['defaults']): Values =>
  deal
    ? {
        name: deal.name,
        organization_id: deal.organization_id,
        main_contact_id: deal.main_contact_id,
        stage: deal.stage,
        value: centsToText(deal.value_cents),
        probability: String(deal.probability),
        close_date: deal.close_date ?? '',
      }
    : {
        name: '',
        organization_id: defaults?.organization_id ?? null,
        main_contact_id: defaults?.main_contact_id ?? null,
        stage: defaults?.stage ?? 'new',
        value: '',
        probability: '',
        close_date: '',
      }

function closeDateHelp(reopening: boolean, stage: StageKey): string | undefined {
  if (reopening) return 'Reopening clears the close date. You can give a new one when you confirm.'
  return isOpenStage(stage) ? undefined : 'Left empty, it is set to today.'
}

/** The organization and main contact pickers. The R9 message sits under Organization and describes both. */
function LinkFields({ id, control, error }: { id: string; control: Control<Values>; error?: string }) {
  const organizations = useOrganizations()
  const contacts = useContacts()
  const organizationId = useWatch({ control, name: 'organization_id' })
  const orgOptions = useMemo(
    () => (organizations.data ?? []).map((o) => ({ value: o.id, label: o.name, hint: o.industry })),
    [organizations.data],
  )
  const organizationName = organizations.data?.find((o) => o.id === organizationId)?.name
  const peopleOptions = useMemo(
    () => contactOptions(contacts.data ?? [], organizationId, organizationName),
    [contacts.data, organizationId, organizationName],
  )
  const orgId = `${id}-organization`
  const contactId = `${id}-contact`
  return (
    <div className="field-row">
      <div className="field">
        <label htmlFor={orgId}>Organization</label>
        <Controller
          control={control}
          name="organization_id"
          render={({ field }) => (
            <SearchableSelect
              id={orgId}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              options={orgOptions}
              placeholder="No organization"
              clearLabel="Clear organization"
              invalid={!!error}
              describedBy={describedBy(orgId, { error })}
            />
          )}
        />
        {error ? (
          <span className="error" id={errorId(orgId)}>
            {error}
          </span>
        ) : null}
      </div>
      <div className="field">
        <label htmlFor={contactId}>Main contact</label>
        <Controller
          control={control}
          name="main_contact_id"
          render={({ field }) => (
            <SearchableSelect
              id={contactId}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              options={peopleOptions}
              placeholder="No main contact"
              clearLabel="Clear main contact"
              invalid={!!error}
              describedBy={error ? errorId(orgId) : undefined}
            />
          )}
        />
      </div>
    </div>
  )
}

function DealFormBody({ onOpenChange, deal, defaults, onSaved }: DealFormProps) {
  const id = useId()
  const save = useSaveDeal()
  const [reopen, setReopen] = useState<{ request: ReopenRequest; data: DealInput } | null>(null)

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: startingValues(deal, defaults),
  })

  // Typed in by hand (R11). Not the form's dirty flag: that compares with the
  // starting value, so typing the old number again after a stage change would look untouched.
  const [probabilityTyped, setProbabilityTyped] = useState(false)
  const stage = useWatch({ control, name: 'stage' })

  async function send(data: DealInput) {
    try {
      const saved = await save.mutateAsync({ id: deal?.id, data })
      toast.info(deal ? `Saved ${saved.name}` : `Added ${saved.name}`)
      onSaved?.(saved)
      onOpenChange(false)
    } catch (error) {
      if (error instanceof ApiError && error.needsReopen && deal) {
        setReopen({ request: { dealName: data.name, from: deal.stage, to: data.stage! }, data })
        return
      }
      applyApiErrors(error, setError, {
        name: 'name',
        organization_id: 'organization_id',
        main_contact_id: 'organization_id',
        stage: 'stage',
        value_cents: 'value',
        probability: 'probability',
        close_date: 'close_date',
      })
    }
  }

  const onSubmit = handleSubmit(async (values) => {
    const data: DealInput = {
      name: values.name.trim(),
      organization_id: values.organization_id,
      main_contact_id: values.main_contact_id,
      stage: values.stage,
      value_cents: parseMoney(values.value) ?? 0,
      probability: probabilityTyped ? Number(values.probability) : null,
      close_date: values.close_date || null,
    }
    await send(data)
  })

  const stageField = register('stage')
  const probabilityField = register('probability')
  const reopening = deal !== null && deal !== undefined && isReopen(deal.stage, stage)

  return (
    <>
      <form onSubmit={onSubmit} noValidate>
        <Field id={`${id}-name`} label="Name" error={errors.name?.message}>
          <input type="text" autoComplete="off" {...register('name')} />
        </Field>
        <LinkFields id={id} control={control} error={errors.organization_id?.message} />
        <div className="field-row">
          <Field id={`${id}-stage`} label="Stage" error={errors.stage?.message}>
            <select
              {...stageField}
              onChange={(e) => {
                void stageField.onChange(e)
                // Show the new stage's usual probability unless it was typed in by hand (R11).
                if (!probabilityTyped) {
                  setValue('probability', deal ? String(stageInfo(e.target.value as StageKey).probability) : '')
                }
              }}
            >
              {STAGES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field
            id={`${id}-probability`}
            label="Probability (%)"
            error={errors.probability?.message}
            help={`Usually ${stageInfo(stage).probability}% at ${stageInfo(stage).name}. It changes with the stage unless you set it.`}
          >
            <input
              type="text"
              inputMode="numeric"
              className="mono"
              placeholder={String(stageInfo(stage).probability)}
              {...probabilityField}
              onChange={(e) => {
                setProbabilityTyped(e.target.value.trim() !== '')
                return probabilityField.onChange(e)
              }}
            />
          </Field>
        </div>
        <div className="field-row">
          <Field id={`${id}-value`} label="Value (US$)" error={errors.value?.message}>
            <input
              type="text"
              inputMode="decimal"
              className="mono"
              placeholder="0"
              autoComplete="off"
              {...register('value')}
            />
          </Field>
          <Field
            id={`${id}-close`}
            label="Close date"
            optional
            error={errors.close_date?.message}
            help={closeDateHelp(reopening, stage)}
          >
            <input type="date" className="mono" {...register('close_date')} disabled={reopening} />
          </Field>
        </div>
        <FormButtons
          submitLabel={deal ? 'Save deal' : 'Add deal'}
          busy={save.isPending}
          onCancel={() => onOpenChange(false)}
        />
      </form>
      <ReopenDialog
        request={reopen?.request ?? null}
        onCancel={() => setReopen(null)}
        onConfirm={async (newCloseDate) => {
          const data = { ...reopen!.data, confirm_reopen: true, new_close_date: newCloseDate, close_date: null }
          setReopen(null)
          await send(data)
        }}
      />
    </>
  )
}
