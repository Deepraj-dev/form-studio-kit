import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { exportFormDocument, FORM_SCHEMA_VERSION, importFormDocument, parseFormDocument } from "form-studio-kit"
import { builtInFields, FormRenderer } from "form-studio-kit/renderer"

function readFixture(name) {
  return readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8")
}

test("deeply nested invalid configuration reports the field path for both import versions", () => {
  const nesting = 12_000
  const config = '{"extra":' + "[".repeat(nesting) + "null" + "]".repeat(nesting) + "}"
  for (const [version, name, properties] of [[1, "name", "config"], [0, "key", "props"]]) {
    const json = `{"schemaVersion":${version},"id":"deep","title":"Deep","fields":[
      {"id":"field","type":"text","${name}":"field","label":"Field","${properties}":${config}}
    ]}`
    const result = importFormDocument(json, builtInFields)
    assert.equal(result.success, false)
    assert.deepEqual(result.issues[0].path, ["fields", 0, properties])
  }
})

test("exports and reimports the conditional onboarding form with stable IDs, sections, and rules", () => {
  const initial = parseFormDocument(JSON.parse(readFixture("conditional-onboarding")), builtInFields)
  assert.equal(initial.success, true)
  const serialized = exportFormDocument(initial.document)
  assert.match(serialized, /^\{\n {2}"schemaVersion": 1,/)

  const restored = importFormDocument(serialized, builtInFields)
  assert.deepEqual(restored, initial)
  assert.deepEqual(importFormDocument("\uFEFF" + serialized, builtInFields), initial)
})

test("migrates the v0 onboarding example while preserving IDs, labels, requirements, and configuration", () => {
  const json = readFixture("legacy-onboarding-v0")
  const legacy = JSON.parse(json)
  const result = importFormDocument(json, builtInFields)
  assert.equal(result.success, true)
  assert.equal(result.migratedFrom, 0)
  assert.deepEqual(result.document, {
    schemaVersion: FORM_SCHEMA_VERSION,
    id: legacy.id,
    title: legacy.title,
    fields: legacy.fields.map(({ key, props, ...field }) => ({ ...field, name: key, config: props })),
  })

  const reimported = importFormDocument(exportFormDocument(result.document), builtInFields)
  assert.deepEqual(reimported, { success: true, document: result.document })

  const html = renderToStaticMarkup(createElement(FormRenderer, { document: result.document, onSubmit: () => {} }))
  assert.match(html, /Legacy team onboarding/)
  assert.match(html, /required=""[^>]*placeholder="Your full name"[^>]*name="fullName"/)
  assert.match(html, /type="email"[^>]*name="workEmail"[^>]*value="avery@example.com"/)
})

test("returns actionable errors for malformed JSON, a missing version, and unsupported versions", () => {
  const malformed = importFormDocument('{"title": }', builtInFields)
  assert.equal(malformed.success, false)
  assert.deepEqual(malformed.issues[0].path, [])
  assert.match(malformed.issues[0].message, /^Invalid JSON/)

  const missing = importFormDocument('{"fields":[]}', builtInFields)
  assert.equal(missing.success, false)
  assert.deepEqual(missing.issues[0].path, ["schemaVersion"])

  const unsupported = importFormDocument('{"schemaVersion":42}', builtInFields)
  assert.deepEqual(unsupported, {
    success: false,
    issues: [{ path: ["schemaVersion"], message: "Unsupported schemaVersion 42. Supported versions are 0 and 1." }],
  })
})

test("reports invalid field configuration in the source version's property names", () => {
  const legacy = JSON.parse(readFixture("legacy-onboarding-v0"))
  legacy.fields[0].props.placeholder = false
  legacy.fields[1].key = legacy.fields[0].key
  const migrated = importFormDocument(JSON.stringify(legacy), builtInFields)
  assert.equal(migrated.success, false)
  assert.deepEqual(migrated.issues.map(issue => issue.path), [
    ["fields", 0, "props", "placeholder"],
    ["fields", 1, "key"],
  ])
  assert.match(migrated.issues[1].message, /Duplicate submission name/)

  const current = JSON.parse(readFixture("conditional-onboarding"))
  current.fields[0].config.defaultValue = "missing"
  const rejected = importFormDocument(JSON.stringify(current), builtInFields)
  assert.equal(rejected.success, false)
  assert.deepEqual(rejected.issues[0].path, ["fields", 0, "config", "defaultValue"])
})

test("rejects unknown legacy properties and missing field registrations", () => {
  const legacy = JSON.parse(readFixture("legacy-onboarding-v0"))
  legacy.fields[0].settings = {}
  const unknown = importFormDocument(JSON.stringify(legacy), builtInFields)
  assert.equal(unknown.success, false)
  assert.deepEqual(unknown.issues[0].path, ["fields", 0])
  assert.match(unknown.issues[0].message, /settings/)

  const unavailable = importFormDocument(readFixture("legacy-onboarding-v0"), {})
  assert.equal(unavailable.success, false)
  assert.deepEqual(unavailable.issues[0].path, ["fields", 0, "type"])
  assert.match(unavailable.issues[0].message, /Unregistered field type "text"/)
})
