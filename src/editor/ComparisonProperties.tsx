import { Dropdown, Input } from "../controls/index.js"
import type { ComparisonRule, FormField } from "../document.js"

export function ComparisonProperties({ fields, field, onChange }: {
  fields: readonly FormField[]
  field: FormField
  onChange: (rule: ComparisonRule | undefined, continuous?: boolean) => void
}) {
  const candidates = fields.filter(candidate => candidate.id !== field.id)
  if (candidates.length === 0) return null
  const rule = field.validateWith
  const source = candidates.find(candidate => candidate.id === rule?.fieldId)
  const supportsAfter = source?.type === field.type && (field.type === "date" || field.type === "number")

  return (
    <fieldset className="fsk-editor__visibility">
      <legend>Compare answers</legend>
      <label>
        Compare with field
        <Dropdown value={rule?.fieldId ?? ""} options={[
          { value: "", label: "No comparison" },
          ...candidates.map(candidate => ({ value: candidate.id, label: candidate.label })),
        ]} onValueChange={fieldId => onChange(fieldId ? { fieldId, operator: "equals" } : undefined)} />
      </label>
      {rule && <>
        <label>
          Comparison
          <Dropdown value={rule.operator} options={[
            { value: "equals", label: "Must match" },
            ...(supportsAfter ? [{ value: "after", label: field.type === "date" ? "Must be after" : "Must be greater than" }] : []),
          ]} onValueChange={value => onChange({ ...rule, operator: value === "after" ? "after" : "equals" })} />
        </label>
        <label>
          Comparison error message
          <Input value={rule.message ?? ""} placeholder="Use the default message"
            onChange={event => {
              const message = event.currentTarget.value
              onChange({ ...rule, message: message.trim() ? message : undefined }, true)
            }} />
        </label>
      </>}
    </fieldset>
  )
}
