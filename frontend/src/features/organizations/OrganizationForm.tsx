// Add or edit an organization (R8, R10, S5). The name is checked for
// duplicates when it loses focus; a bare domain gets https:// when the
// website field loses focus, and again on submit, since pressing Enter in the
// field submits without leaving it.
import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { fetchOrganizationDuplicates, useSaveOrganization } from '../../api/hooks'
import type { Organization } from '../../api/types'
import { Dialog } from '../../components/Dialog'
import { Field, FormButtons } from '../../components/Field'
import { toast } from '../../components/Toast'
import { applyApiErrors, blankToNull, LIMITS, optionalText, requiredName } from '../../lib/forms'
import { withScheme } from '../../lib/safeHref'

const schema = z.object({
  name: requiredName,
  website: optionalText(LIMITS.website).refine(
    (v) => v === '' || /^https?:\/\//i.test(v),
    'Website must start with http:// or https://',
  ),
  industry: optionalText(),
  notes: optionalText(LIMITS.long),
})
type Values = z.infer<typeof schema>

export interface OrganizationFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Leave out to add a new organization. */
  organization?: Organization | null
  onSaved?: (saved: Organization) => void
}

export function OrganizationForm(props: OrganizationFormProps) {
  // Mount the form only while open, so it starts fresh each time.
  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={props.organization ? `Edit ${props.organization.name}` : 'Add organization'}
    >
      {props.open ? <OrganizationFormBody {...props} /> : null}
    </Dialog>
  )
}

function OrganizationFormBody({ onOpenChange, organization, onSaved }: OrganizationFormProps) {
  const id = useId()
  const save = useSaveOrganization()
  const [duplicate, setDuplicate] = useState<ReactNode>(null)
  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    setError,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: organization?.name ?? '',
      website: organization?.website ?? '',
      industry: organization?.industry ?? '',
      notes: organization?.notes ?? '',
    },
  })

  async function checkDuplicate(name: string) {
    const text = name.trim()
    if (!text) return setDuplicate(null)
    try {
      const found = await fetchOrganizationDuplicates(text, organization?.id)
      setDuplicate(
        found.length ? (
          <>
            An organization called <Link to={`/organizations/${found[0].id}`}>{found[0].name}</Link> already exists.
          </>
        ) : null,
      )
    } catch {
      setDuplicate(null) // A warning only: never block saving on it.
    }
  }

  const submit = handleSubmit(async (values) => {
    const data = {
      name: values.name.trim(),
      website: blankToNull(values.website),
      industry: blankToNull(values.industry),
      notes: blankToNull(values.notes),
    }
    try {
      const saved = await save.mutateAsync({ id: organization?.id, data })
      toast.info(organization ? `Saved ${saved.name}` : `Added ${saved.name}`)
      onSaved?.(saved)
      onOpenChange(false)
    } catch (error) {
      applyApiErrors(error, setError, { name: 'name', website: 'website', industry: 'industry', notes: 'notes' })
    }
  })

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    const typed = getValues('website')
    const fixed = withScheme(typed)
    if (fixed !== typed) setValue('website', fixed)
    return submit(event)
  }

  const nameField = register('name')
  const websiteField = register('website')
  return (
    <form onSubmit={onSubmit} noValidate>
      <Field id={`${id}-name`} label="Name" error={errors.name?.message} warning={duplicate}>
        <input
          type="text"
          autoComplete="off"
          {...nameField}
          onBlur={(e) => {
            nameField.onBlur(e)
            void checkDuplicate(e.target.value)
          }}
        />
      </Field>
      <Field id={`${id}-website`} label="Website" optional error={errors.website?.message}>
        <input
          type="text"
          inputMode="url"
          placeholder="https://example.com"
          autoComplete="off"
          {...websiteField}
          onBlur={(e) => {
            const fixed = withScheme(e.target.value)
            if (fixed !== e.target.value) setValue('website', fixed, { shouldValidate: !!errors.website })
            websiteField.onBlur(e)
          }}
        />
      </Field>
      <Field id={`${id}-industry`} label="Industry" optional error={errors.industry?.message}>
        <input type="text" autoComplete="off" {...register('industry')} />
      </Field>
      <Field id={`${id}-notes`} label="Notes" optional error={errors.notes?.message}>
        <textarea {...register('notes')} />
      </Field>
      <FormButtons submitLabel={organization ? 'Save organization' : 'Add organization'} busy={save.isPending} onCancel={() => onOpenChange(false)} />
    </form>
  )
}
