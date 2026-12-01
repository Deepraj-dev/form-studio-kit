import type { FormField, VisibilityRule } from "../document.js"
import type { FieldValue } from "../registry.js"
import { blockedVisibilitySources } from "../visibility.js"
import { readOptions } from "./options.js"

const emptyValues = { string: "", number: 0, boolean: true, empty: null }

function initialValue(field: FormField): FieldValue {
  switch (field.type) {
    case "select": return readOptions(field.config.options)[0]?.value ?? null
    case "checkbox": return true
    case "number": return 0
    case "date": return null
    default: return ""
  }
}

function AnswerValue({ field, value, onChange }: {
  field: FormField
  value: FieldValue
  onChange: (value: FieldValue, continuous?: boolean) => void
}) {
  const options = field.type === "select" ? readOptions(field.config.options) : []
  if (options.length > 0) {
    const choices: { label: string; value: FieldValue }[] = [{ label: "No selection", value: null }, ...options]
    if (!choices.some(choice => choice.value === value)) {
      choices.push({ label: `Current value (${JSON.stringify(value)})`, value })
    }
    return (
      <label>
        Compare with
        <select value={JSON.stringify(value)} onChange={event => {
          const choice = choices.find(choice => JSON.stringify(choice.value) === event.currentTarget.value)
          if (choice) onChange(choice.value)
        }}>
          {choices.map(choice => (
            <option key={JSON.stringify(choice.value)} value={JSON.stringify(choice.value)}>{choice.label}</option>
          ))}
        </select>
      </label>
    )
  }

  const type = value === null ? "empty" : typeof value

  return (
    <>
      <label>
        Answer type
        <select value={type} onChange={event => onChange(emptyValues[event.currentTarget.value as keyof typeof emptyValues])}>
          <option value="string">Text</option>
          <option value="number">Number</option>
          <option value="boolean">Checkbox</option>
          <option value="empty">No answer (null)</option>
        </select>
      </label>
      {typeof value === "string" && (
        <label>
          Compare with
          <input value={value} onChange={event => onChange(event.currentTarget.value, true)} />
        </label>
      )}
      {typeof value === "number" && (
        <label>
          Compare with
          <input type="number" step="any" value={value} onInput={event => {
            const answer = event.currentTarget.valueAsNumber
            if (Number.isFinite(answer)) onChange(answer, true)
          }} />
        </label>
      )}
      {typeof value === "boolean" && (
        <label>
          Compare with
          <select value={String(value)} onChange={event => onChange(event.currentTarget.value === "true")}>
            <option value="true">Checked</option>
            <option value="false">Unchecked</option>
          </select>
        </label>
      )}
    </>
  )
}

export function VisibilityProperties({ fields, field, onChange }: {
  fields: readonly FormField[]
  field: FormField
  onChange: (rule: VisibilityRule | undefined, continuous?: boolean) => void
}) {
  const blocked = blockedVisibilitySources(fields, field.id)
  const sources = fields.filter(source => !blocked.has(source.id))
  const rule = field.showWhen
  const source = sources.find(item => item.id === rule?.fieldId)

  return (
    <fieldset className="fsk-editor__visibility">
      <legend>Visibility</legend>
      <label>
        Show based on
        <select value={source?.id ?? ""} onChange={event => {
          const selected = sources.find(item => item.id === event.currentTarget.value)
          onChange(selected ? { fieldId: selected.id, operator: "equals", value: initialValue(selected) } : undefined)
        }}>
          <option value="">Always visible</option>
          {sources.map(item => <option key={item.id} value={item.id}>{item.label} ({item.name})</option>)}
        </select>
      </label>
      {rule && source && (
        <>
          <label>
            Condition
            <select value={rule.operator} onChange={event => onChange({
              ...rule, operator: event.currentTarget.value === "notEquals" ? "notEquals" : "equals",
            })}>
              <option value="equals">Equals</option>
              <option value="notEquals">Does not equal</option>
            </select>
          </label>
          <AnswerValue field={source} value={rule.value}
            onChange={(value, continuous) => onChange({ ...rule, value }, continuous)} />
        </>
      )}
      {sources.length === 0 && <small>Add an independent field to use its answer here.</small>}
    </fieldset>
  )
}
