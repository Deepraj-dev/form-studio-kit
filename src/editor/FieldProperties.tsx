import { useId, useState } from "react"
import type { DocumentIssue, FormDocument, FormField } from "../document.js"
import { getRegistryEntry } from "../registry.js"
import type { FieldRegistry, JsonValue } from "../registry.js"
import { updateField } from "./document-edits.js"
import type { EditorChange } from "./history.js"
import { readOptions } from "./options.js"
import type { SelectOption } from "./options.js"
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
            <input value={option.label} onChange={event => edit(index, "label", event.currentTarget.value)} />
          </label>
          <label>
            Option {index + 1} value
            <input value={option.value} onChange={event => edit(index, "value", event.currentTarget.value)} />
          </label>
          <button type="button" onClick={() => onChange(options.filter((_, position) => position !== index))}>
            Remove option {index + 1}
          </button>
        </div>
      ))}
      <button type="button" onClick={add}>Add option</button>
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
        <input value={draft.label} aria-invalid={commonError("label")}
          aria-describedby={commonError("label") ? errorId : undefined}
          onChange={event => edit({ ...draft, label: event.currentTarget.value }, `label:${field.id}`)} />
      </label>
      <label>
        Submission name
        <input value={draft.name} aria-invalid={commonError("name")}
          aria-describedby={commonError("name") ? errorId : undefined}
          onChange={event => edit({ ...draft, name: event.currentTarget.value }, `name:${field.id}`)} />
      </label>
      <label className="fsk-editor__toggle">
        <input type="checkbox" checked={draft.required ?? false}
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
        if (property.control === "checkbox") {
          return (
            <label className="fsk-editor__toggle" key={key}>
              <input type="checkbox" checked={value === true} aria-invalid={invalid}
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
              <input type="number" step="any" value={typeof value === "number" ? value : ""}
                aria-invalid={invalid} aria-describedby={invalid ? errorId : undefined}
                onInput={event => {
                  const input = event.currentTarget
                  if (!input.validity.badInput) editConfig(key, input.value === "" ? undefined : input.valueAsNumber, group)
                }} />
            </label>
          )
        }
        return (
          <label key={key}>
            {property.label}
            <input type={property.control} value={typeof value === "string" ? value : ""}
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
      {current && errorId && (
        <div id={errorId} role="alert" className="fsk-editor__errors">
          <p>Fix these properties to update the preview.</p>
          <ul>{current.issues.map((issue, index) => <li key={index}>{issue.message}</li>)}</ul>
        </div>
      )}
      <div className="fsk-editor__actions">
        <button type="button" onClick={onDuplicate}>Duplicate field</button>
        <button type="button" className="fsk-editor__delete" onClick={onDelete}>Delete field</button>
      </div>
    </div>
  )
}
