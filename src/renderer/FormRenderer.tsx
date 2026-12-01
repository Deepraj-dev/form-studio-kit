"use client"

import { useEffect, useId, useRef, useState } from "react"
import type { FormEvent } from "react"
import type { FormDocument } from "../document.js"
import { groupFields } from "../layout.js"
import type { FieldRegistry } from "../registry.js"
import { builtInFields } from "./fields.js"
import { resolveFields, submitFields, validateFields } from "./submission.js"
import type { FieldDraft, SubmittedValues } from "./submission.js"

export interface FormRendererProps {
  document: FormDocument
  registry?: FieldRegistry
  onSubmit: (values: SubmittedValues) => void
  submitLabel?: string
}

/** Render a document parsed against the same registry. */
export function FormRenderer(props: FormRendererProps) {
  return <FormInstance key={props.document.id} {...props} />
}

function FormInstance({ document, registry = builtInFields, onSubmit, submitLabel = "Submit" }: FormRendererProps) {
  const formId = useId()
  const titleId = `${formId}-title`
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [drafts, setDrafts] = useState<ReadonlyMap<string, FieldDraft>>(() => new Map())
  const [failure, setFailure] = useState<{ inputId: string } | null>(null)
  const groups = groupFields(document).map(group => ({
    section: group.section,
    fields: resolveFields(group.fields, registry, drafts),
  }))
  const fields = groups.flatMap(group => group.fields)
  const errors = failure ? validateFields(fields) : undefined

  useEffect(() => {
    if (!failure) return
    const title = titleRef.current
    const root = title?.getRootNode() as Document | ShadowRoot | undefined
    const control = root?.getElementById?.(failure.inputId)
    if (control) control.focus()
    else title?.focus()
  }, [failure])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const invalidId = submitFields(fields, onSubmit)
    setFailure(invalidId === undefined ? null : { inputId: `${formId}-field-${invalidId}` })
  }

  function renderField({ field, definition, value }: (typeof fields)[number]) {
    const Field = definition.component
    const inputId = `${formId}-field-${field.id}`
    const error = errors?.get(field.id)
    const errorId = error ? `${inputId}-error` : undefined

    return (
      <div key={field.id}>
        <label htmlFor={inputId}>{field.label}{field.required && <span aria-hidden="true"> *</span>}</label>
        <Field config={field.config} inputId={inputId} name={field.name}
          value={value} required={field.required ?? false} invalid={error !== undefined}
          {...(errorId ? { errorId } : {})}
          onChange={nextValue => setDrafts(previous => new Map(previous).set(field.id, {
            type: field.type, value: nextValue,
          }))} />
        {error && <p id={errorId}>{error}</p>}
      </div>
    )
  }

  return (
    <form aria-labelledby={titleId} noValidate onSubmit={submit}>
      <h2 ref={titleRef} id={titleId} tabIndex={-1}>{document.title}</h2>
      {errors && errors.size > 0 && <p role="alert">Review the fields with errors and submit again.</p>}
      {groups.map(({ section, fields }) => section && fields.length > 0 ? (
        <fieldset key={section.id}>
          <legend>{section.title}</legend>
          {fields.map(renderField)}
        </fieldset>
      ) : fields.map(renderField))}
      <button type="submit">{submitLabel}</button>
    </form>
  )
}
