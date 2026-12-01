import type { FormDocument, FormField } from "../document.js"
import { groupFields } from "../layout.js"
import { getRegistryEntry } from "../registry.js"
import type { FieldDefinition, FieldRegistry, FieldValue, JsonObject } from "../registry.js"
import { visibleFieldIds } from "../visibility.js"

export type SubmittedValues = Record<string, FieldValue>

export interface FieldDraft {
  type: string
  value: FieldValue
}

export interface ResolvedField {
  field: FormField
  definition: FieldDefinition<JsonObject>
  value: FieldValue
}

export function resolveFields(
  fields: readonly FormField[],
  registry: FieldRegistry,
  drafts: ReadonlyMap<string, FieldDraft>,
): ResolvedField[] {
  return fields.map(field => {
    const entry = getRegistryEntry(registry, field.type)
    if (!entry) throw new Error(`Missing field type "${field.type}" in the renderer registry.`)

    // Parsing with this registry ties each configuration to its registered field type.
    const definition = entry as FieldDefinition<JsonObject>
    const draft = drafts.get(field.id)
    const value = draft?.type === field.type ? draft.value : definition.getDefaultValue?.(field.config) ?? null
    return { field, definition, value }
  })
}

export function resolveVisibleGroups(
  document: FormDocument,
  registry: FieldRegistry,
  drafts: ReadonlyMap<string, FieldDraft>,
) {
  const groups = groupFields(document).map(group => ({
    section: group.section,
    fields: resolveFields(group.fields, registry, drafts),
  }))
  if (!document.fields.some(field => field.showWhen)) return groups

  const answers = new Map(groups.flatMap(group => group.fields.map(({ field, value }) => [field.id, value] as const)))
  const visible = visibleFieldIds(document.fields, answers)
  return groups.map(group => ({ ...group, fields: group.fields.filter(({ field }) => visible.has(field.id)) }))
}

function isEmpty(value: FieldValue): boolean {
  return value === null || (typeof value === "string" && !value.trim())
    || (Array.isArray(value) && value.length === 0)
}

function matchesValue(left: FieldValue, right: FieldValue) {
  if (!Array.isArray(left) || !Array.isArray(right)) return left === right
  if (left.length !== right.length) return false

  const counts = new Map<string, number>()
  for (const value of right) counts.set(value, (counts.get(value) ?? 0) + 1)
  for (const value of left) {
    const remaining = counts.get(value) ?? 0
    if (remaining === 0) return false
    counts.set(value, remaining - 1)
  }
  return true
}

export function validateFields(fields: readonly ResolvedField[]): Map<string, string> {
  const errors = new Map<string, string>()

  for (const { field, definition, value } of fields) {
    if (field.required && (value === false || isEmpty(value))) {
      errors.set(field.id, `${field.label} is required.`)
      continue
    }

    const message = definition.validate?.(value, field.config)
    if (message) {
      errors.set(field.id, message)
    } else if (typeof value === "number" && !Number.isFinite(value)) {
      errors.set(field.id, "Enter a finite number.")
    }
  }

  const byId = new Map(fields.map(field => [field.field.id, field]))
  const invalid = new Set(errors.keys())
  for (const { field, value } of fields) {
    const rule = field.validateWith
    if (!rule || invalid.has(field.id) || isEmpty(value)) continue
    const source = byId.get(rule.fieldId)
    if (!source || invalid.has(source.field.id) || isEmpty(source.value)) continue

    const matches = rule.operator === "equals" ? matchesValue(value, source.value)
      : typeof value === "number" && typeof source.value === "number" ? value > source.value
        : typeof value === "string" && typeof source.value === "string" && value > source.value
    if (!matches) {
      errors.set(field.id, rule.message ?? (rule.operator === "equals"
        ? `${field.label} must match ${source.field.label}.`
        : `${field.label} must be after ${source.field.label}.`))
    }
  }

  return errors
}

export function submissionValues(fields: readonly ResolvedField[]): SubmittedValues {
  return Object.fromEntries(fields.map(({ field, value }) => [field.name, Array.isArray(value) ? [...value] : value]))
}

export function submitFields(
  fields: readonly ResolvedField[],
  onSubmit: (values: SubmittedValues) => void,
): string | undefined {
  const firstInvalid = validateFields(fields).keys().next()
  if (!firstInvalid.done) return firstInvalid.value

  onSubmit(submissionValues(fields))
  return undefined
}
