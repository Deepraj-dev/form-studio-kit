import { Button, Checkbox, DateInput, Input } from "../controls/index.js"
import { useId, useState } from "react"
import type { DocumentIssue, FormDocument, FormField } from "../document.js"
import { getRegistryEntry } from "../registry.js"
import type { FieldRegistry, JsonValue } from "../registry.js"
import { updateField } from "./document-edits.js"
import type { EditorChange } from "./history.js"
import { readOptions } from "./options.js"
import type { SelectOption } from "./options.js"
import { ComparisonProperties } from "./ComparisonProperties.js"
import { VisibilityProperties } from "./VisibilityProperties.js"

interface FieldPropertiesProps {
  document: FormDocument
  field: FormField
  registry: FieldRegistry
  onChange: EditorChange
  revision: number
  onDuplicate: () => void
  onDelete: () => void
}

interface PropertyEdit {
  source: FormField
  draft: FormField
  issues: DocumentIssue[]
  revision: number
}

function OptionProperties({ label, value, onChange }: {
  label: string
  value: JsonValue | undefined
  onChange: (value: JsonValue, cell?: string) => void
}) {
  const options = readOptions(value)

  function add() {
    const used = new Set(options.map(option => option.value))
    let next = options.length + 1
    while (used.has(`option-${next}`)) next++
    onChange([...options, { label: `Option ${next}`, value: `option-${next}` }])
  }

  function edit(index: number, key: keyof SelectOption, value: string) {
    onChange(options.map((option, position) => position === index ? { ...option, [key]: value } : option), `${index}:${key}`)
  }

  return (
    <fieldset>
      <legend>{label}</legend>
      {options.map((option, index) => (
        <div className="fsk-editor__option" key={index}>
          <label>
            Option {index + 1} label
            <Input value={option.label} onChange={event => edit(index, "label", event.currentTarget.value)} />
          </label>
          <label>
            Option {index + 1} value
            <Input value={option.value} onChange={event => edit(index, "value", event.currentTarget.value)} />
          </label>
          <Button type="button" onClick={() => onChange(options.filter((_, position) => position !== index))}>
            Remove option {index + 1}
          </Button>
        </div>
      ))}
      <Button type="button" onClick={add}>Add option</Button>
    </fieldset>
  )
}

export function FieldProperties({ document, field, registry, onChange, revision, onDuplicate, onDelete }: FieldPropertiesProps) {
  const id = useId()
  const [editing, setEditing] = useState<PropertyEdit | null>(null)
  const current = editing?.source === field && editing.revision === revision ? editing : null
  const draft = current?.draft ?? field
  const entry = getRegistryEntry(registry, field.type)

  function edit(next: FormField, group?: string) {
    const result = updateField(document, next, registry)
    if (result.success) {
      setEditing({ source: result.field, draft: next, issues: [], revision })
      onChange(result.document, group)
    } else {
      setEditing({ source: field, draft: next, issues: result.issues, revision })
    }
  }

  function editConfig(key: string, value: JsonValue | undefined, group?: string) {
    const config = { ...draft.config, [key]: value }
    if (value === undefined) delete config[key]
    edit({ ...draft, config }, group)
  }

  const errorId = current?.issues.length ? `${id}-errors` : undefined
  const commonError = (property: string) => (
    current?.issues.some(issue => issue.path[2] === property) || undefined
  )

  return (
    <div className="fsk-editor__properties" aria-describedby={errorId}>
      <label>
        Field label
        <Input value={draft.label} aria-invalid={commonError("label")}
          aria-describedby={commonError("label") ? errorId : undefined}
          onChange={event => edit({ ...draft, label: event.currentTarget.value }, `label:${field.id}`)} />
      </label>
      <label>
        Submission name
        <Input value={draft.name} aria-invalid={commonError("name")}
          aria-describedby={commonError("name") ? errorId : undefined}
          onChange={event => edit({ ...draft, name: event.currentTarget.value }, `name:${field.id}`)} />
      </label>
      <label className="fsk-editor__toggle">
        <Checkbox checked={draft.required ?? false}
          onChange={event => edit({ ...draft, required: event.currentTarget.checked })} />
        Required
      </label>
      {Object.entries(entry?.editableProperties ?? {}).map(([key, property]) => {
        if (!property) return null
        const value = draft.config[key]
        const group = `config:${field.id}:${JSON.stringify(key)}`
        const invalid = current?.issues.some(issue => issue.path[2] === "config" && issue.path[3] === key) || undefined

        if (property.control === "options") {
          return <OptionProperties key={key} label={property.label} value={value}
            onChange={(next, cell) => editConfig(key, next, cell === undefined ? undefined : `${group}:${cell}`)} />
        }
        if (property.control === "selections") {
          const selected = Array.isArray(value) ? value : []
          const options = readOptions(draft.config.options)
          const valid = selected.filter(item => options.some(option => option.value === item))
          return (
            <fieldset key={key} aria-describedby={invalid ? errorId : undefined}>
              <legend>{property.label}</legend>
              {options.map((option, index) => (
                <label className="fsk-editor__toggle" key={index}>
                  <Checkbox checked={selected.includes(option.value)} aria-invalid={invalid}
                    onChange={event => editConfig(key, event.currentTarget.checked
                      ? [...selected, option.value] : selected.filter(item => item !== option.value))} />
                  {option.label}
                </label>
              ))}
              {valid.length !== selected.length &&
                <Button onClick={() => editConfig(key, valid)}>
                  Remove unavailable defaults
                </Button>}
            </fieldset>
          )
        }
        if (property.control === "checkbox") {
          return (
            <label className="fsk-editor__toggle" key={key}>
              <Checkbox checked={value === true} aria-invalid={invalid}
                aria-describedby={invalid ? errorId : undefined}
                onChange={event => editConfig(key, event.currentTarget.checked)} />
              {property.label}
            </label>
          )
        }
        if (property.control === "number") {
          return (
            <label key={key}>
              {property.label}
              <Input type="number" step="any" value={typeof value === "number" ? value : ""}
                aria-invalid={invalid} aria-describedby={invalid ? errorId : undefined}
                onInput={event => {
                  const input = event.currentTarget
                  if (!input.validity.badInput) editConfig(key, input.value === "" ? undefined : input.valueAsNumber, group)
                }} />
            </label>
          )
        }
        if (property.control === "date") {
          const inputId = `${id}-${encodeURIComponent(key)}`
          return (
            <div key={key}>
              <label htmlFor={inputId}>{property.label}</label>
              <DateInput id={inputId} value={typeof value === "string" ? value : ""}
                aria-invalid={invalid} aria-describedby={invalid ? errorId : undefined}
                onValueChange={next => editConfig(key, next || undefined, group)} />
            </div>
          )
        }
        return (
          <label key={key}>
            {property.label}
            <Input type={property.control} value={typeof value === "string" ? value : ""}
              aria-invalid={invalid} aria-describedby={invalid ? errorId : undefined}
              onChange={event => editConfig(key, event.currentTarget.value || undefined, group)} />
          </label>
        )
      })}
      <VisibilityProperties fields={document.fields} field={draft} onChange={(rule, continuous) => {
        const next = { ...draft }
        if (rule) next.showWhen = rule
        else delete next.showWhen
        edit(next, continuous ? `visibility:${field.id}:value` : undefined)
      }} />
      <ComparisonProperties fields={document.fields} field={draft} onChange={(rule, continuous) => {
        const next = { ...draft }
        if (rule) next.validateWith = rule
        else delete next.validateWith
        edit(next, continuous ? `comparison:${field.id}:message` : undefined)
      }} />
      {current && errorId && (
        <div id={errorId} role="alert" className="fsk-editor__errors">
          <p>Fix these properties to update the preview.</p>
          <ul>{current.issues.map((issue, index) => <li key={index}>{issue.message}</li>)}</ul>
        </div>
      )}
      <div className="fsk-editor__actions">
        <Button type="button" onClick={onDuplicate}>Duplicate field</Button>
        <Button type="button" variant="danger" onClick={onDelete}>Delete field</Button>
      </div>
    </div>
  )
}
