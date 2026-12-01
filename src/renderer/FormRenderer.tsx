"use client"

import { useEffect, useId, useRef, useState } from "react"
import type { FormEvent } from "react"
import { joinClasses } from "../join-classes.js"
import { Button } from "../controls/index.js"
import type { FormDocument } from "../document.js"
import type { FieldRegistry, FieldValue } from "../registry.js"
import { builtInFields } from "./fields.js"
import { resolveVisibleGroups, submissionValues, validateFields } from "./submission.js"
import type { ResolvedField, SubmittedValues } from "./submission.js"
import { resolveSubmissionErrors } from "./submission-errors.js"
import type { FieldError, FormSubmitContext } from "./submission-errors.js"
import { createDrafts, snapshotValues } from "./values.js"

export type FormRendererClassNames = Partial<Record<
  "title" | "section" | "sectionTitle" | "field" | "label" | "control" | "popup" | "error" | "validationSummary" | "submit", string | undefined
>>

export interface FormRendererProps {
  className?: string | undefined
  classNames?: FormRendererClassNames | undefined
  document: FormDocument
  registry?: FieldRegistry
  /** Return submission errors by field name, optionally through a Promise. */
  onSubmit: (values: SubmittedValues, context: FormSubmitContext) => unknown
  submitLabel?: string
  initialValues?: Readonly<SubmittedValues>
  onValuesChange?: (values: SubmittedValues) => void
  resetLabel?: string
  layout?: "form" | "steps"
}

function isAsync(result: unknown): result is PromiseLike<unknown> {
  return (typeof result === "object" && result !== null || typeof result === "function")
    && "then" in result && typeof result.then === "function"
}

/** Render a document parsed against the same registry. */
export function FormRenderer(props: FormRendererProps) {
  return <FormInstance key={props.document.id} {...props} />
}

function FormInstance({
  document, registry = builtInFields, onSubmit, submitLabel = "Submit", className, classNames,
  initialValues, onValuesChange, resetLabel, layout = "form",
}: FormRendererProps) {
  const formId = useId()
  const titleId = `${formId}-title`
  const titleRef = useRef<HTMLHeadingElement>(null)
  const summaryRef = useRef<HTMLParagraphElement>(null)
  const stepRef = useRef<HTMLParagraphElement>(null)
  const [drafts, setDrafts] = useState(() => createDrafts(document, initialValues))
  const draftRef = useRef(drafts)
  const attempt = useRef<AbortController | null>(null)
  const [focus, setFocus] = useState<{ target: "step" | "summary" } | { target: "field"; id: string }>()
  const [checkedIds, setCheckedIds] = useState<ReadonlySet<string>>(() => new Set())
  const [remoteErrors, setRemoteErrors] = useState<readonly FieldError[]>([])
  const [formError, setFormError] = useState<string>()
  const [status, setStatus] = useState<"idle" | "pending" | "success">("idle")
  const [step, setStep] = useState<{ key: string; index: number }>()
  const groups = resolveVisibleGroups(document, registry, drafts)
  const fields = groups.flatMap(group => group.fields)
  const steps = layout === "steps" ? groups.filter(group => group.fields.length > 0) : []
  const stepIndex = steps.findIndex(group => (group.section?.id ?? "") === step?.key)
  const currentIndex = stepIndex >= 0 ? stepIndex : Math.min(step?.index ?? 0, Math.max(0, steps.length - 1))
  const currentStep = steps[currentIndex]
  const shownGroups = currentStep ? [currentStep] : groups
  const canContinue = currentIndex < steps.length - 1
  const errors = checkedIds.size > 0 ? validateFields(fields) : undefined
  const fieldsById = new Map(fields.map(({ field }) => [field.id, field.name]))
  const currentFields = useRef(fieldsById)
  currentFields.current = fieldsById
  const visibleErrors = new Map(remoteErrors.filter(error => fieldsById.get(error.id) === error.name).map(error => [error.id, error.message]))
  const hasLocalErrors = shownGroups.some(group => group.fields.some(({ field }) => checkedIds.has(field.id) && errors?.has(field.id)))
  const hasRemoteErrors = shownGroups.some(group => group.fields.some(({ field }) => visibleErrors.has(field.id)))
  const summary = formError ?? (hasLocalErrors || hasRemoteErrors ? "Review the fields with errors and submit again." : undefined)

  useEffect(() => () => {
    const active = attempt.current
    attempt.current = null
    active?.abort()
  }, [])

  useEffect(() => {
    if (!focus) return
    const title = titleRef.current
    if (focus.target === "step") {
      (stepRef.current ?? title)?.focus()
    } else if (focus.target === "summary") {
      (summaryRef.current ?? title)?.focus()
    } else if (focus.target === "field") {
      const root = title?.getRootNode() as Document | ShadowRoot | undefined
      const control = root?.getElementById?.(`${formId}-field-${focus.id}`)
      const target = control ?? summaryRef.current ?? title
      target?.focus()
    }
  }, [focus, formId])

  function updateDrafts(next: Map<string, { type: string; value: FieldValue }>) {
    draftRef.current = next
    setDrafts(next)
    onValuesChange?.(snapshotValues(document, registry, next))
  }

  function changeValue(field: ResolvedField["field"], value: FieldValue) {
    if (attempt.current) return
    setStatus("idle")
    setFormError(undefined)
    setRemoteErrors(previous => previous.length ? previous.filter(error => error.id !== field.id) : previous)
    updateDrafts(new Map(draftRef.current).set(field.id, { type: field.type, value: Array.isArray(value) ? [...value] : value }))
  }

  function goTo(index: number) {
    const group = steps[index]
    if (!group) return
    setStep({ key: group.section?.id ?? "", index })
    setFocus({ target: "step" })
  }

  function focusField(id: string) {
    const index = steps.findIndex(group => group.fields.some(({ field }) => field.id === id))
    if (index >= 0) goTo(index)
    setFocus({ target: "field", id })
  }

  function reset() {
    const active = attempt.current
    attempt.current = null
    active?.abort()
    setStep(undefined)
    setCheckedIds(new Set())
    setRemoteErrors([])
    setFormError(undefined)
    setStatus("idle")
    setFocus({ target: "step" })
    updateDrafts(createDrafts(document, initialValues))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (attempt.current) return

    // Read the latest drafts even if the host submits before the next React render.
    const latest = resolveVisibleGroups(document, registry, draftRef.current).flatMap(group => group.fields)
    const validation = validateFields(latest)
    const scoped = canContinue && currentStep ? latest.filter(({ field }) => field.sectionId === currentStep.section?.id) : latest
    const invalid = scoped.find(({ field }) => validation.has(field.id))
    if (invalid) {
      setCheckedIds(previous => new Set([...previous, ...scoped.map(({ field }) => field.id)]))
      focusField(invalid.field.id)
      return
    }
    if (canContinue) {
      goTo(currentIndex + 1)
      return
    }

    const controller = new AbortController()
    attempt.current = controller
    setCheckedIds(new Set())
    setRemoteErrors([])
    setFormError(undefined)

    function complete(result: unknown, async: boolean) {
      if (attempt.current !== controller) return
      const { fields: remote, message } = resolveSubmissionErrors(result, latest.filter(({ field }) => currentFields.current.get(field.id) === field.name))
      attempt.current = null
      setRemoteErrors(remote)
      setFormError(message)
      setStatus(remote.length > 0 || message || !async ? "idle" : "success")
      const first = remote[0]
      if (first) focusField(first.id)
      else if (message) setFocus({ target: "summary" })
    }

    function fail() {
      if (attempt.current !== controller) return
      attempt.current = null
      setStatus("idle")
      setFormError("Could not submit the form. Your answers were kept. Please try again.")
      setFocus({ target: "summary" })
    }

    try {
      const values = submissionValues(latest)
      // Keep single-argument callbacks (including React state setters) on their original contract.
      const result = onSubmit.length >= 2 ? onSubmit(values, { signal: controller.signal })
        : (onSubmit as (answers: SubmittedValues) => unknown)(values)
      if (isAsync(result)) {
        setStatus("pending")
        void Promise.resolve(result).then(value => complete(value, true)).catch(fail)
      } else {
        complete(result, false)
      }
    } catch {
      fail()
    }
  }

  function renderField({ field, definition, value }: ResolvedField) {
    const Field = definition.component
    const inputId = `${formId}-field-${field.id}`
    const labelId = `${formId}-label-${field.id}`
    const label = <>{field.label}{field.required && <span aria-hidden="true"> *</span>}</>
    const error = (checkedIds.has(field.id) ? errors?.get(field.id) : undefined) ?? visibleErrors.get(field.id)
    const errorId = error ? `${formId}-error-${field.id}` : undefined

    return (
      <div key={field.id} className={classNames?.field} data-field-id={field.id} data-field-type={field.type}>
        {definition.inputGroup ? <span id={labelId} className={joinClasses("fsk-field-label", classNames?.label)}>{label}{field.required && <span className="fsk-form-sr-only"> (required)</span>}</span>
          : <label htmlFor={inputId} className={classNames?.label}>{label}</label>}
        <Field config={field.config} inputId={inputId} name={field.name}
          value={value} className={classNames?.control} popupClassName={classNames?.popup} required={field.required ?? false} invalid={error !== undefined}
          {...(definition.inputGroup ? { labelId } : {})}
          {...(status === "pending" ? { disabled: true } : {})}
          {...(errorId ? { errorId } : {})}
          onChange={nextValue => changeValue(field, nextValue)} />
        {error && <p className={joinClasses("fsk-form-error", classNames?.error)} id={errorId}>{error}</p>}
      </div>
    )
  }

  return (
    <form aria-labelledby={titleId} noValidate onSubmit={submit} className={joinClasses("fsk-form", className)}>
      <h2 ref={titleRef} id={titleId} tabIndex={-1} className={classNames?.title}>{document.title}</h2>
      {steps.length > 1 && <p ref={stepRef} tabIndex={-1} role="status" className="fsk-form-progress">
        Step {currentIndex + 1} of {steps.length}{currentStep?.section && ` · ${currentStep.section.title}`}
      </p>}
      {summary && <p ref={summaryRef} tabIndex={-1} role="alert" className={classNames?.validationSummary}>{summary}</p>}
      {shownGroups.map(({ section, fields }) => section && fields.length > 0 ? (
        <fieldset key={section.id} className={classNames?.section} data-section-id={section.id}>
          <legend className={classNames?.sectionTitle}>{section.title}</legend>
          {fields.map(renderField)}
        </fieldset>
      ) : fields.map(renderField))}
      {currentIndex > 0 && <Button variant="secondary" disabled={status === "pending"} onClick={() => goTo(currentIndex - 1)}>Back</Button>}
      <Button type="submit" variant="primary" className={classNames?.submit} disabled={status === "pending"}>
        {status === "pending" ? "Submitting…" : canContinue ? "Next" : submitLabel}
      </Button>
      {resetLabel && <Button variant="secondary" onClick={reset}>{resetLabel}</Button>}
      <div aria-live="polite" className={status === "success" ? undefined : "fsk-form-sr-only"}>
        {status === "pending" && <span className="fsk-form-sr-only">Submitting…</span>}
        {status === "success" && <p>Form submitted.</p>}
      </div>
    </form>
  )
}
