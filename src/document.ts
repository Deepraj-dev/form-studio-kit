import { z } from "zod"
import { getRegistryEntry } from "./registry.js"
import type { FieldRegistry, JsonObject, JsonValue } from "./registry.js"

export const FORM_SCHEMA_VERSION = 1

const stableId = z.string().regex(
  /^[A-Za-z0-9_-]+$/,
  "Expected a stable ID containing only letters, digits, underscores, or hyphens",
)

const submissionName = z.string().regex(
  /^[A-Za-z][A-Za-z0-9_-]*$/,
  "Expected a submission name starting with a letter and containing only letters, digits, underscores, or hyphens",
)

const nonBlank = z.string().refine(value => value.trim().length > 0, {
  message: "Expected non-blank text",
})

function isJsonValue(value: unknown, ancestors: Set<object>): value is JsonValue {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return true
  }
  if (typeof value === "number") return Number.isFinite(value)
  if (typeof value !== "object" || ancestors.has(value)) return false

  const prototype: unknown = Object.getPrototypeOf(value)
  if (!Array.isArray(value) && prototype !== Object.prototype && prototype !== null) {
    return false
  }

  ancestors.add(value)
  const valid = Array.isArray(value)
    ? Object.keys(value).length === value.length
      && Array.from(value).every(item => isJsonValue(item, ancestors))
    : Object.values(value).every(item => isJsonValue(item, ancestors))
  ancestors.delete(value)
  return valid
}

function isJsonObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    && isJsonValue(value, new Set())
}

const configSchema = z.custom<JsonObject>(isJsonObject, "Expected a JSON configuration object")

const fieldSchema = z.strictObject({
  id: stableId,
  type: nonBlank,
  name: submissionName,
  label: nonBlank,
  required: z.boolean().optional(),
  config: configSchema,
})

const documentSchema = z.strictObject({
  schemaVersion: z.literal(FORM_SCHEMA_VERSION, {
    error: "Expected schemaVersion 1. This version is required to read the document",
  }),
  id: stableId,
  title: nonBlank,
  fields: z.array(fieldSchema),
})

type FieldMetadata = Omit<z.infer<typeof fieldSchema>, "type" | "config">
type FieldType<Registry> = Extract<keyof Registry, string>

export type FormField<Registry extends FieldRegistry = FieldRegistry> = {
  [Type in FieldType<Registry>]: FieldMetadata & {
    type: Type
    config: z.output<Registry[Type]["configSchema"]>
  }
}[FieldType<Registry>]

export interface FormDocument<Registry extends FieldRegistry = FieldRegistry> {
  schemaVersion: typeof FORM_SCHEMA_VERSION
  id: string
  title: string
  fields: FormField<Registry>[]
}

export interface DocumentIssue {
  path: readonly (string | number)[]
  message: string
}

export type DocumentParseResult<Registry extends FieldRegistry> =
  | { success: true; document: FormDocument<Registry> }
  | { success: false; issues: DocumentIssue[] }

function formatIssues(issues: readonly z.ZodIssue[], prefix: DocumentIssue["path"] = []): DocumentIssue[] {
  return issues.map(issue => ({
    path: [...prefix, ...issue.path.map(segment => typeof segment === "symbol" ? String(segment) : segment)],
    message: issue.message,
  }))
}

export function createId(): string {
  return globalThis.crypto.randomUUID()
}

/** Validate parsed JSON and return a document typed to the supplied registry. */
export function parseFormDocument<Registry extends FieldRegistry>(
  input: unknown,
  registry: Registry,
): DocumentParseResult<Registry> {
  const result = documentSchema.safeParse(input)
  if (!result.success) return { success: false, issues: formatIssues(result.error.issues) }

  const issues: DocumentIssue[] = []
  const fieldIds = new Set([result.data.id])
  const fieldNames = new Set<string>()
  const fields: FormField<Registry>[] = []

  for (const [index, field] of result.data.fields.entries()) {
    const path = ["fields", index]
    if (fieldIds.has(field.id)) {
      issues.push({ path: [...path, "id"], message: `Duplicate ID "${field.id}"` })
    }
    fieldIds.add(field.id)

    if (fieldNames.has(field.name)) {
      issues.push({ path: [...path, "name"], message: `Duplicate submission name "${field.name}"` })
    }
    fieldNames.add(field.name)

    const entry = getRegistryEntry(registry, field.type)
    if (!entry) {
      issues.push({ path: [...path, "type"], message: `Unregistered field type "${field.type}"` })
      continue
    }

    const config = entry.configSchema.safeParse(field.config)
    if (!config.success) {
      issues.push(...formatIssues(config.error.issues, [...path, "config"]))
      continue
    }

    if (!isJsonObject(config.data)) {
      issues.push({ path: [...path, "config"], message: "The field schema must return a JSON configuration object" })
      continue
    }

    // The own-key lookup and its schema associate the field type with its config.
    fields.push({ ...field, config: config.data } as FormField<Registry>)
  }

  return issues.length > 0
    ? { success: false, issues }
    : { success: true, document: { ...result.data, fields } }
}
