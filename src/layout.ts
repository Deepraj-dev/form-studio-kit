import type { FormDocument, FormField, FormSection } from "./document.js"

export interface FieldGroup {
  section?: FormSection
  fields: FormField[]
}

/** Unsectioned fields come first, followed by named sections in document order. */
export function groupFields(document: FormDocument): FieldGroup[] {
  const unsectioned: FieldGroup = { fields: [] }
  const sections = new Map<string, FieldGroup>(
    (document.sections ?? []).map(section => [section.id, { section, fields: [] }]),
  )

  for (const field of document.fields) {
    const group = sections.get(field.sectionId ?? "") ?? unsectioned
    group.fields.push(field)
  }

  return [unsectioned, ...sections.values()]
}
