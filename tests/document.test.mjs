import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { createElement } from "react"
import { z } from "zod"
import { createFieldRegistry, createId, defineField, parseFormDocument } from "form-studio-kit"

const fixture = JSON.parse(readFileSync(new URL("./fixtures/onboarding.json", import.meta.url), "utf8"))

const rating = defineField({
  label: "Rating",
  configSchema: z.strictObject({
    max: z.number().int().min(1),
    hint: z.string().optional(),
  }),
  component: ({ config, inputId, name }) => createElement("input", {
    id: inputId,
    name,
    type: "number",
    min: 1,
    max: config.max,
  }),
  editableProperties: {
    max: { label: "Maximum", control: "number" },
    hint: { label: "Hint", control: "text" },
  },
})

const registry = createFieldRegistry({ rating })

test("registers a custom React component and validates the onboarding fixture", () => {
  assert.equal(registry.rating.component, rating.component)
  assert.deepEqual(parseFormDocument(fixture, registry), { success: true, document: fixture })
})

test("rejects invalid config, duplicate IDs and names, and unregistered field types", () => {
  const invalid = structuredClone(fixture)
  invalid.fields[0].config.max = "10"
  invalid.fields.push({ ...invalid.fields[0], type: "constructor" })

  const result = parseFormDocument(invalid, registry)
  assert.equal(result.success, false)
  assert.deepEqual(result.issues.map(issue => issue.path), [
    ["fields", 0, "config", "max"],
    ["fields", 1, "id"],
    ["fields", 1, "name"],
    ["fields", 1, "type"],
  ])
  assert.match(result.issues[0].message, /expected number/i)
  assert.match(result.issues[1].message, /Duplicate ID/)
  assert.match(result.issues[2].message, /Duplicate submission name/)
  assert.match(result.issues[3].message, /Unregistered field type/)
})

test("rejects an unsupported schema version and malformed document envelope", () => {
  const badVersion = parseFormDocument({ ...fixture, schemaVersion: 2 }, registry)
  assert.equal(badVersion.success, false)
  assert.deepEqual(badVersion.issues[0].path, ["schemaVersion"])
  assert.match(badVersion.issues[0].message, /schemaVersion 1/)

  const badFields = parseFormDocument({ ...fixture, fields: null }, registry)
  assert.equal(badFields.success, false)
  assert.deepEqual(badFields.issues[0].path, ["fields"])
})

test("accepts omitted optional config and rejects non-JSON config", () => {
  const input = structuredClone(fixture)
  input.fields[0].config = { max: 5 }
  assert.equal(parseFormDocument(input, registry).success, true)

  const circular = {}
  circular.self = circular
  for (const config of [circular, { max: Infinity }, { max: 5, hint: undefined }]) {
    input.fields[0].config = config
    const result = parseFormDocument(input, registry)
    assert.equal(result.success, false)
    assert.deepEqual(result.issues[0].path, ["fields", 0, "config"])
    assert.match(result.issues[0].message, /JSON configuration object/)
  }
})

test("generates distinct stable IDs and keeps them unchanged during parsing", () => {
  const documentId = createId()
  const fieldId = createId()
  assert.match(documentId, /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/)
  assert.notEqual(fieldId, documentId)

  const input = structuredClone(fixture)
  input.id = documentId
  input.fields[0].id = fieldId

  const result = parseFormDocument(input, registry)
  assert.equal(result.success, true)
  assert.equal(result.document.id, documentId)
  assert.equal(result.document.fields[0].id, fieldId)
})

test("generates valid UUIDs for documents and fields when Web Crypto lacks randomUUID", t => {
  const crypto = globalThis.crypto
  t.mock.getter(globalThis, "crypto", () => ({ getRandomValues: crypto.getRandomValues.bind(crypto) }))

  const documentId = createId()
  const fieldId = createId()
  assert.match(documentId, /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/)
  assert.match(fieldId, /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/)
  assert.notEqual(documentId, fieldId)
})
