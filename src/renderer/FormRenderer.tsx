"use client"

import { useEffect, useId, useRef, useState } from "react"
import type { FormEvent } from "react"
import { joinClasses } from "../join-classes.js"
import { Button } from "../controls/index.js"
import type { FormDocument } from "../document.js"
import type { FieldRegistry } from "../registry.js"
import { builtInFields } from "./fields.js"
import { resolveVisibleGroups, submitFields, validateFields } from "./submission.js"
import type { FieldDraft, SubmittedValues } from "./submission.js"

export type FormRendererClassNames = Partial<Record<
  "title" | "section" | "sectionTitle" | "field" | "label" | "control" | "popup" | "error" | "validationSummary" | "submit", string | undefined
>>

export interface FormRendererProps {
  className?: string | undefined
  classNames?: FormRendererClassNames | undefined
  document: FormDocument
  registry?: FieldRegistry
  onSubmit: (values: SubmittedValues) => void
  submitLabel?: string
}

/** Render a document parsed against the same registry. */
export function FormRenderer(props: FormRendererProps) {
  return <FormInstance key={props.document.id} {...props} />
}

function FormInstance({ document, registry = builtInFields, onSubmit, submitLabel = "Submit", className, classNames }: FormRendererProps) {
  const formId = useId()
  const titleId = `${formId}-title`
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [drafts, setDrafts] = useState<ReadonlyMap<string, FieldDraft>>(() => new Map())
  const [failure, setFailure] = useState<{ inputId: string } | null>(null)
  const groups = resolveVisibleGroups(document, registry, drafts)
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
      <div key={field.id} className={classNames?.field} data-field-id={field.id} data-field-type={field.type}>
        <label htmlFor={inputId} className={classNames?.label}>{field.label}{field.required && <span aria-hidden="true"> *</span>}</label>
        <Field config={field.config} inputId={inputId} name={field.name}
          value={value} className={classNames?.control} popupClassName={classNames?.popup} required={field.required ?? false} invalid={error !== undefined}
          {...(errorId ? { errorId } : {})}
          onChange={nextValue => setDrafts(previous => new Map(previous).set(field.id, {
            type: field.type, value: nextValue,
          }))} />
        {error && <p className={joinClasses("fsk-form-error", classNames?.error)} id={errorId}>{error}</p>}
      </div>
    )
  }

  return (
    <form aria-labelledby={titleId} noValidate onSubmit={submit} className={joinClasses("fsk-form", className)}>
      <h2 ref={titleRef} id={titleId} tabIndex={-1} className={classNames?.title}>{document.title}</h2>
      {errors && errors.size > 0 && <p role="alert" className={classNames?.validationSummary}>Review the fields with errors and submit again.</p>}
      {groups.map(({ section, fields }) => section && fields.length > 0 ? (
        <fieldset key={section.id} className={classNames?.section} data-section-id={section.id}>
          <legend className={classNames?.sectionTitle}>{section.title}</legend>
          {fields.map(renderField)}
        </fieldset>
      ) : fields.map(renderField))}
      <Button type="submit" variant="primary" className={classNames?.submit}>{submitLabel}</Button>
    </form>
  )
}
