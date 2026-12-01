import { createId, FORM_SCHEMA_VERSION, parseFormDocument } from "../document.js"
import type { FormDocument, FormField } from "../document.js"
import { groupFields } from "../layout.js"
import type { FieldRegistry, JsonObject } from "../registry.js"

export function createFormDocument(title = "Untitled form"): FormDocument {
  return { id: createId(), schemaVersion: FORM_SCHEMA_VERSION, title: title.trim() || "Untitled form", fields: [] }
}

export function getPalette(registry: FieldRegistry) {
  return Object.entries(registry).flatMap(([type, entry]) => {
    if (!type.trim() || !entry.label.trim()) return []

    const config = entry.configSchema.safeParse(entry.initialConfig ?? {})
    return [{ type, label: entry.label, config: config.success ? config.data : undefined }]
  })
}

function uniqueName(fields: readonly FormField[], preferredName: string): string {
  const base = preferredName.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^[^A-Za-z]+/, "") || "field"
  const used = new Set(fields.map(field => field.name))
  if (!used.has(base)) return base

  let suffix = 2
  while (used.has(`${base}-${suffix}`)) suffix++
  return `${base}-${suffix}`
}

export function addField(document: FormDocument, type: string, label: string, config: JsonObject, sectionId?: string) {
  const field: FormField = {
    id: createId(),
    name: uniqueName(document.fields, type),
    label,
    type,
    config: structuredClone(config),
    ...(sectionId === undefined ? {} : { sectionId }),
  }
  return { document: { ...document, fields: [...document.fields, field] }, selectedId: field.id }
}

export function addSection(document: FormDocument) {
  const sections = document.sections ?? []
  const id = createId()
  const section = { id, title: `Section ${sections.length + 1}` }
  return { document: { ...document, sections: [...sections, section] }, sectionId: id }
}

export function removeSection(document: FormDocument, id: string): FormDocument {
  const fields = document.fields.filter(field => field.sectionId !== id)
  const released = document.fields.filter(field => field.sectionId === id).map(field => {
    const { sectionId: _, ...unsectioned } = field
    return unsectioned
  })
  return {
    ...document,
    sections: document.sections?.filter(section => section.id !== id),
    fields: [...fields, ...released],
  }
}

export function duplicateField(document: FormDocument, id: string) {
  const fields = document.fields.slice()
  const index = fields.findIndex(field => field.id === id)
  const source = fields[index]
  if (!source) return undefined

  const copy = {
    ...source,
    id: createId(),
    name: uniqueName(fields, source.name),
    label: `${source.label} copy`,
    config: structuredClone(source.config),
    ...(source.showWhen ? { showWhen: { ...source.showWhen } } : {}),
    ...(source.validateWith ? { validateWith: { ...source.validateWith } } : {}),
  }
  fields.splice(index + 1, 0, copy)
  return { document: { ...document, fields }, selectedId: copy.id }
}

export function deleteField(document: FormDocument, id: string) {
  const visible = groupFields(document).flatMap(group => group.fields)
  const index = visible.findIndex(field => field.id === id)
  if (index < 0) return undefined

  const fields = document.fields.filter(field => field.id !== id).map(field => {
    if (field.showWhen?.fieldId !== id && field.validateWith?.fieldId !== id) return field
    const remaining = { ...field }
    if (field.showWhen?.fieldId === id) delete remaining.showWhen
    if (field.validateWith?.fieldId === id) delete remaining.validateWith
    return remaining
  })
  return { document: { ...document, fields }, selectedId: (visible[index + 1] ?? visible[index - 1])?.id }
}

export function updateField(document: FormDocument, draft: FormField, registry: FieldRegistry) {
  const index = document.fields.findIndex(field => field.id === draft.id)
  if (index < 0) {
    return { success: false as const, issues: [{ path: ["fields"], message: "This field is no longer on the canvas." }] }
  }
  const fields = document.fields.slice()
  fields[index] = draft

  const result = parseFormDocument({ ...document, fields }, registry)
  if (!result.success) return result

  // Keep untouched fields stable so their local inspector state survives unrelated edits.
  const normalized = result.document.fields[index] ?? draft
  fields[index] = normalized
  return { success: true as const, document: { ...document, fields }, field: normalized }
}
