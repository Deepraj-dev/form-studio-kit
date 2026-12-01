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

interface ResolvedField {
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

export function validateFields(fields: readonly ResolvedField[]): Map<string, string> {
  const errors = new Map<string, string>()

  for (const { field, definition, value } of fields) {
    const empty = value === null || value === false || (typeof value === "string" && !value.trim())
    if (field.required && empty) {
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

  return errors
}

export function submitFields(
  fields: readonly ResolvedField[],
  onSubmit: (values: SubmittedValues) => void,
): string | undefined {
  const firstInvalid = validateFields(fields).keys().next()
  if (!firstInvalid.done) return firstInvalid.value

  onSubmit(Object.fromEntries(fields.map(({ field, value }) => [field.name, value])))
  return undefined
}
