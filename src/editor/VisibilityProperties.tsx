import { Dropdown, Input } from "../controls/index.js"
import type { FormField, VisibilityRule } from "../document.js"
import { blockedVisibilitySources } from "../visibility.js"
import { readOptions } from "./options.js"

const emptyValues = { string: "", number: 0, boolean: true, empty: null }

function initialValue(field: FormField): VisibilityRule["value"] {
  switch (field.type) {
    case "select":
    case "radio": return readOptions(field.config.options)[0]?.value ?? null
    case "multiSelect": return readOptions(field.config.options)[0]?.value ?? ""
    case "checkbox": return true
    case "number": return 0
    case "date": return null
    default: return ""
  }
}

function AnswerValue({ field, value, onChange }: {
  field: FormField
  value: VisibilityRule["value"]
  onChange: (value: VisibilityRule["value"], continuous?: boolean) => void
}) {
  const multiple = field.type === "multiSelect"
  const options = field.type === "select" || field.type === "radio" || multiple ? readOptions(field.config.options) : []
  if (options.length > 0) {
    const choices: { label: string; value: VisibilityRule["value"] }[] = multiple ? [...options] : [{ label: "No selection", value: null }, ...options]
    if (!choices.some(choice => choice.value === value)) {
      choices.push({ label: `Current value (${JSON.stringify(value)})`, value })
    }
    return (
      <label>
        Compare with
        <Dropdown value={JSON.stringify(value)}
          options={choices.map(choice => ({ value: JSON.stringify(choice.value), label: choice.label }))}
          onValueChange={value => {
            const choice = choices.find(choice => JSON.stringify(choice.value) === value)
            if (choice) onChange(choice.value)
          }} />
      </label>
    )
  }

  const type = value === null ? "empty" : typeof value

  return (
    <>
      <label>
        Answer type
        <Dropdown value={type} onValueChange={value => onChange(emptyValues[value as keyof typeof emptyValues])}
          options={[
            { value: "string", label: "Text" }, { value: "number", label: "Number" },
            { value: "boolean", label: "Checkbox" }, { value: "empty", label: "No answer (null)" },
          ]} />
      </label>
      {typeof value === "string" && (
        <label>
          Compare with
          <Input value={value} onChange={event => onChange(event.currentTarget.value, true)} />
        </label>
      )}
      {typeof value === "number" && (
        <label>
          Compare with
          <Input type="number" step="any" value={value} onInput={event => {
            const answer = event.currentTarget.valueAsNumber
            if (Number.isFinite(answer)) onChange(answer, true)
          }} />
        </label>
      )}
      {typeof value === "boolean" && (
        <label>
          Compare with
          <Dropdown value={String(value)} onValueChange={answer => onChange(answer === "true")}
            options={[{ value: "true", label: "Checked" }, { value: "false", label: "Unchecked" }]} />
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
        <Dropdown value={source?.id ?? ""} options={[
          { value: "", label: "Always visible" },
          ...sources.map(item => ({ value: item.id, label: `${item.label} (${item.name})` })),
        ]} onValueChange={value => {
          const selected = sources.find(item => item.id === value)
          onChange(selected ? { fieldId: selected.id, operator: selected.type === "multiSelect" ? "includes" : "equals", value: initialValue(selected) } : undefined)
        }} />
      </label>
      {rule && source && (
        <>
          <label>
            Condition
            <Dropdown value={rule.operator}
              options={source.type === "multiSelect"
                ? [{ value: "includes", label: "Includes" }, { value: "notIncludes", label: "Does not include" }]
                : [{ value: "equals", label: "Equals" }, { value: "notEquals", label: "Does not equal" }]}
              onValueChange={value => onChange({ ...rule, operator: value as VisibilityRule["operator"] })} />
          </label>
          <AnswerValue field={source} value={rule.value}
            onChange={(value, continuous) => onChange({ ...rule, value }, continuous)} />
        </>
      )}
      {sources.length === 0 && <small>Add an independent field to use its answer here.</small>}
    </fieldset>
  )
}
