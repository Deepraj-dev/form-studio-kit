import type { FormDocument } from "../document.js"
import type { FieldRegistry, FieldValue } from "../registry.js"
import { resolveFields } from "./submission.js"
import type { FieldDraft, SubmittedValues } from "./submission.js"

function isInitialValue(value: unknown): value is FieldValue {
  return value === null || typeof value === "boolean" || typeof value === "string"
    || (typeof value === "number" && Number.isFinite(value))
    || (Array.isArray(value) && Array.from(value).every(item => typeof item === "string"))
}

export function createDrafts(document: FormDocument, values: Readonly<SubmittedValues> | undefined) {
  const drafts = new Map<string, FieldDraft>()
  if (!values) return drafts
  for (const field of document.fields) {
    if (!Object.hasOwn(values, field.name)) continue
    const value = values[field.name]
    if (isInitialValue(value)) drafts.set(field.id, {
      type: field.type,
      value: Array.isArray(value) ? [...value] : value,
    })
  }
  return drafts
}

export function snapshotValues(document: FormDocument, registry: FieldRegistry, drafts: ReadonlyMap<string, FieldDraft>): SubmittedValues {
  return Object.fromEntries(resolveFields(document.fields, registry, drafts).map(({ field, value }) => [
    field.name,
    typeof value === "number" && !Number.isFinite(value) ? null : Array.isArray(value) ? [...value] : value,
  ]))
}
