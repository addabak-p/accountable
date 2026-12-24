// Add or edit a contact (R8, R10). The email is checked for duplicates when
// it loses focus and before saving. The organization is optional and can be cleared.
import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useMemo } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { fetchContactDuplicates, useOrganizations, useSaveContact } from '../../api/hooks'
import type { Contact, ContactStatus } from '../../api/types'
import { statusName } from '../../components/Badge'
import { Dialog } from '../../components/Dialog'
import { describedBy, errorId, Field, FormButtons } from '../../components/Field'
import { SearchableSelect } from '../../components/SearchableSelect'
import { toast } from '../../components/Toast'
import { applyApiErrors, blankToNull, optionalEmail, optionalText, requiredName } from '../../lib/forms'
import { useDuplicateCheck } from '../../lib/useDuplicateCheck'

export const STATUSES: ContactStatus[] = ['lead', 'qualified', 'customer']

const schema = z.object({
  name: requiredName,
  organization_id: z.number().nullable(),
  email: optionalEmail,
  phone: optionalText(),
  job_title: optionalText(),
  status: z.enum(['lead', 'qualified', 'customer']),
})
type Values = z.infer<typeof schema>

export interface ContactFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  contact?: Contact | null
  /** For a new contact: the organization to start with. */
  organizationId?: number | null
  onSaved?: (saved: Contact) => void
}

export function ContactForm(props: ContactFormProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange} title={props.contact ? `Edit ${props.contact.name}` : 'Add contact'}>
      {props.open ? <ContactFormBody {...props} /> : null}
    </Dialog>
  )
}

function ContactFormBody({ onOpenChange, contact, organizationId = null, onSaved }: ContactFormProps) {
  const id = useId()
  const save = useSaveContact()
  const organizations = useOrganizations()
  const duplicates = useDuplicateCheck((email) => fetchContactDuplicates(email, contact?.id))
  const {
    register,
    control,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: contact?.name ?? '',
      organization_id: contact ? contact.organization_id : organizationId,
      email: contact?.email ?? '',
      phone: contact?.phone ?? '',
      job_title: contact?.job_title ?? '',
      status: contact?.status ?? 'lead',
    },
  })

  const orgOptions = useMemo(
    () => (organizations.data ?? []).map((o) => ({ value: o.id, label: o.name, hint: o.industry })),
    [organizations.data],
  )

  const found = duplicates.duplicate
  const warning = found ? (
    <>
      <Link to={`/contacts/${found.id}`}>{found.name}</Link> already has this email.
    </>
  ) : null

  const onSubmit = handleSubmit(async (values) => {
    if (!(await duplicates.readyToSave(values.email))) return setFocus('email')
    const data = {
      name: values.name.trim(),
      organization_id: values.organization_id,
      email: blankToNull(values.email),
      phone: blankToNull(values.phone),
      job_title: blankToNull(values.job_title),
      status: values.status,
    }
    try {
      const saved = await save.mutateAsync({ id: contact?.id, data })
      toast.info(contact ? `Saved ${saved.name}` : `Added ${saved.name}`)
      onSaved?.(saved)
      onOpenChange(false)
    } catch (error) {
      applyApiErrors(error, setError, {
        name: 'name',
        organization_id: 'organization_id',
        email: 'email',
        phone: 'phone',
        job_title: 'job_title',
        status: 'status',
      })
    }
  })

  const emailField = register('email')
  const orgId = `${id}-organization`
  return (
    <form onSubmit={onSubmit} noValidate>
      <Field id={`${id}-name`} label="Name" error={errors.name?.message}>
        <input type="text" autoComplete="off" {...register('name')} />
      </Field>
      <div className="field">
        <label htmlFor={orgId}>
          Organization<span className="optional"> (optional)</span>
        </label>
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
              invalid={!!errors.organization_id}
              describedBy={describedBy(orgId, { error: errors.organization_id })}
            />
          )}
        />
        {errors.organization_id ? (
          <span className="error" id={errorId(orgId)}>
            {errors.organization_id.message}
          </span>
        ) : null}
      </div>
      <div className="field-row">
        <Field id={`${id}-email`} label="Email" optional error={errors.email?.message} warning={warning}>
          <input
            type="email"
            autoComplete="off"
            {...emailField}
            onChange={(e) => {
              duplicates.clear()
              return emailField.onChange(e)
            }}
            onBlur={(e) => {
              duplicates.onBlur(e)
              return emailField.onBlur(e)
            }}
          />
        </Field>
        <Field id={`${id}-phone`} label="Phone" optional error={errors.phone?.message}>
          <input type="tel" autoComplete="off" {...register('phone')} />
        </Field>
      </div>
      <div className="field-row">
        <Field id={`${id}-job`} label="Job title" optional error={errors.job_title?.message}>
          <input type="text" autoComplete="off" {...register('job_title')} />
        </Field>
        <Field id={`${id}-status`} label="Status" error={errors.status?.message}>
          <select {...register('status')}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusName(s)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <FormButtons
        submitLabel={duplicates.stopped ? 'Save anyway' : contact ? 'Save contact' : 'Add contact'}
        busy={isSubmitting || save.isPending}
        onCancel={() => onOpenChange(false)}
      />
    </form>
  )
}
