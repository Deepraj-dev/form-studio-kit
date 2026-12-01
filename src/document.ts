import { z } from "zod"
import { getRegistryEntry } from "./registry.js"
import type { FieldRegistry, JsonObject, JsonValue } from "./registry.js"
import { cyclicVisibilityFields } from "./visibility.js"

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

function isJsonValue(input: unknown): input is JsonValue {
  const pending: ({ value: unknown } | { leave: object })[] = [{ value: input }]
  const ancestors = new Set<object>()
  while (pending.length > 0) {
    const item = pending.pop()!
    if ("leave" in item) {
      ancestors.delete(item.leave)
      continue
    }

    const { value } = item
    if (value === null || typeof value === "string" || typeof value === "boolean") continue
    if (typeof value === "number" && Number.isFinite(value)) continue
    if (typeof value !== "object" || ancestors.has(value)) return false

    if (Array.isArray(value)) {
      if (Object.keys(value).length !== value.length) return false
    } else {
      const prototype: unknown = Object.getPrototypeOf(value)
      if (prototype !== Object.prototype && prototype !== null) return false
    }
    ancestors.add(value)
    pending.push({ leave: value })
    for (const child of Array.isArray(value) ? Array.from(value) : Object.values(value)) {
      pending.push({ value: child })
    }
  }
  return true
}

function isJsonObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    && isJsonValue(value)
}

const configSchema = z.custom<JsonObject>(isJsonObject, "Expected a JSON configuration object")

const visibilityRuleSchema = z.strictObject({
  fieldId: stableId,
  operator: z.enum(["equals", "notEquals", "includes", "notIncludes"]),
  value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
}).refine(rule => (rule.operator !== "includes" && rule.operator !== "notIncludes") || typeof rule.value === "string", {
  path: ["value"], message: "Selection rules require a text option value",
})

const comparisonRuleSchema = z.strictObject({
  fieldId: stableId,
  operator: z.enum(["equals", "after"]),
  message: nonBlank.optional(),
})

const fieldSchema = z.strictObject({
  id: stableId,
  type: nonBlank,
  name: submissionName,
  label: nonBlank,
  required: z.boolean().optional(),
  sectionId: stableId.optional(),
  showWhen: visibilityRuleSchema.optional(),
  validateWith: comparisonRuleSchema.optional(),
  config: configSchema,
})

const sectionSchema = z.strictObject({ id: stableId, title: nonBlank })

const documentSchema = z.strictObject({
  schemaVersion: z.literal(FORM_SCHEMA_VERSION, {
    error: "Expected schemaVersion 1. This version is required to read the document",
  }),
  id: stableId,
  title: nonBlank,
  sections: z.array(sectionSchema).optional(),
  fields: z.array(fieldSchema),
})

const versionHeader = z.object({
  schemaVersion: z.number().int().nonnegative({ error: "Expected a non-negative integer schemaVersion" }),
}, { error: "Expected a form document object" })

const legacyFieldSchema = fieldSchema.pick({ id: true, type: true, label: true, required: true }).extend({
  key: submissionName,
  props: configSchema,
})

const legacyDocumentSchema = documentSchema.pick({ id: true, title: true }).extend({
  schemaVersion: z.literal(0),
  fields: z.array(legacyFieldSchema),
})

type FieldMetadata = Omit<z.infer<typeof fieldSchema>, "type" | "config">
type FieldType<Registry> = Extract<keyof Registry, string>

export type FormField<Registry extends FieldRegistry = FieldRegistry> = {
  [Type in FieldType<Registry>]: FieldMetadata & {
    type: Type
    config: z.output<Registry[Type]["configSchema"]>
  }
}[FieldType<Registry>]

export type FormSection = z.infer<typeof sectionSchema>
export type VisibilityRule = z.infer<typeof visibilityRuleSchema>
export type ComparisonRule = z.infer<typeof comparisonRuleSchema>

interface FormDocumentHeader {
  schemaVersion: typeof FORM_SCHEMA_VERSION
  id: string
  title: string
  sections?: FormSection[] | undefined
}

export type FormDocument<Registry extends FieldRegistry = FieldRegistry> = FormDocumentHeader & {
  fields: FormField<Registry>[]
}

export interface DocumentIssue {
  path: readonly (string | number)[]
  message: string
}

type DocumentFailure = { success: false; issues: DocumentIssue[] }

export type DocumentParseResult<Registry extends FieldRegistry> =
  | { success: true; document: FormDocument<Registry> }
  | DocumentFailure

export type DocumentImportResult<Registry extends FieldRegistry> =
  | { success: true; document: FormDocument<Registry>; migratedFrom?: number }
  | DocumentFailure

function formatIssues(issues: readonly z.ZodIssue[], prefix: DocumentIssue["path"] = []): DocumentIssue[] {
  return issues.map(issue => ({
    path: [...prefix, ...issue.path.map(segment => typeof segment === "symbol" ? String(segment) : segment)],
    message: issue.message,
  }))
}

export function createId(): string {
  const crypto = globalThis.crypto
  if (typeof crypto?.randomUUID === "function") return crypto.randomUUID()
  if (typeof crypto?.getRandomValues !== "function") {
    throw new Error("Creating a form or field ID requires Web Crypto.")
  }

  // Some browser contexts expose getRandomValues without randomUUID.
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("")
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-")
}

/** Validate parsed JSON and return a document typed to the supplied registry. */
export function parseFormDocument<Registry extends FieldRegistry>(
  input: unknown,
  registry: Registry,
): DocumentParseResult<Registry> {
  const result = documentSchema.safeParse(input)
  if (!result.success) return { success: false, issues: formatIssues(result.error.issues) }

  const issues: DocumentIssue[] = []
  const ids = new Set([result.data.id])
  const sectionIds = new Set<string>()
  const fieldNames = new Set<string>()
  const fieldsById = new Map(result.data.fields.map(field => [field.id, field]))
  const cyclicFields = cyclicVisibilityFields(result.data.fields)
  const fields: FormField<Registry>[] = []

  for (const [index, section] of (result.data.sections ?? []).entries()) {
    if (ids.has(section.id)) {
      issues.push({ path: ["sections", index, "id"], message: `Duplicate ID "${section.id}"` })
    }
    ids.add(section.id)
    sectionIds.add(section.id)
  }

  for (const [index, field] of result.data.fields.entries()) {
    const path = ["fields", index]
    if (ids.has(field.id)) {
      issues.push({ path: [...path, "id"], message: `Duplicate ID "${field.id}"` })
    }
    ids.add(field.id)

    if (field.sectionId !== undefined && !sectionIds.has(field.sectionId)) {
      issues.push({ path: [...path, "sectionId"], message: `Unknown section "${field.sectionId}"` })
    }

    if (field.showWhen) {
      const sourceId = field.showWhen.fieldId
      const rulePath = [...path, "showWhen", "fieldId"]
      if (sourceId === field.id) {
        issues.push({ path: rulePath, message: "A field cannot depend on itself" })
      } else if (!fieldsById.has(sourceId)) {
        issues.push({ path: rulePath, message: `Unknown visibility source field "${sourceId}"` })
      } else if (cyclicFields.has(field.id)) {
        issues.push({ path: rulePath, message: "Visibility rules cannot form a cycle" })
      }
    }

    if (field.validateWith) {
      const rule = field.validateWith
      const source = fieldsById.get(rule.fieldId)
      const rulePath = [...path, "validateWith", "fieldId"]
      if (rule.fieldId === field.id) {
        issues.push({ path: rulePath, message: "A field cannot validate against itself" })
      } else if (!source) {
        issues.push({ path: rulePath, message: `Unknown validation source field "${rule.fieldId}"` })
      } else if (rule.operator === "after" && (source.type !== field.type || (field.type !== "date" && field.type !== "number"))) {
        issues.push({ path: [...path, "validateWith", "operator"], message: "After requires two date fields or two number fields" })
      }
    }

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

/** Serialize a validated document for storage or transfer. */
export function exportFormDocument(document: FormDocument): string {
  return JSON.stringify(document, null, 2)
}

/** Decode JSON, migrate a supported older format, and validate with the target registry. */
export function importFormDocument<Registry extends FieldRegistry>(
  json: string,
  registry: Registry,
): DocumentImportResult<Registry> {
  let input: unknown
  try {
    input = JSON.parse(json.replace(/^\uFEFF/, ""))
  } catch (error) {
    const location = error instanceof SyntaxError ? error.message.match(/\bposition \d+(?: \(line \d+ column \d+\))?/)?.[0] : undefined
    const message = location ? `Invalid JSON at ${location}.` : "Invalid JSON. Check the document syntax."
    return { success: false, issues: [{ path: [], message }] }
  }

  const header = versionHeader.safeParse(input)
  if (!header.success) return { success: false, issues: formatIssues(header.error.issues) }

  switch (header.data.schemaVersion) {
    case FORM_SCHEMA_VERSION:
      return parseFormDocument(input, registry)
    case 0:
      return migrateV0(input, registry)
    default:
      return {
        success: false,
        issues: [{
          path: ["schemaVersion"],
          message: `Unsupported schemaVersion ${header.data.schemaVersion}. Supported versions are 0 and ${FORM_SCHEMA_VERSION}.`,
        }],
      }
  }
}

function migrateV0<Registry extends FieldRegistry>(input: unknown, registry: Registry): DocumentImportResult<Registry> {
  const legacy = legacyDocumentSchema.safeParse(input)
  if (!legacy.success) return { success: false, issues: formatIssues(legacy.error.issues) }

  const { id, title, fields } = legacy.data
  const result = parseFormDocument({
    schemaVersion: FORM_SCHEMA_VERSION,
    id,
    title,
    fields: fields.map(({ key, props, ...field }) => ({ ...field, name: key, config: props })),
  }, registry)

  if (result.success) return { ...result, migratedFrom: legacy.data.schemaVersion }

  // Report migrated validation failures against the original JSON property names.
  const issues = result.issues.map(issue => {
    const [collection, index, key, ...tail] = issue.path
    if (collection !== "fields" || typeof index !== "number") return issue
    const originalKey = key === "config" ? "props" : key === "name" ? "key" : key
    return originalKey === undefined ? issue : { ...issue, path: [collection, index, originalKey, ...tail] }
  })
  return { success: false, issues }
}
