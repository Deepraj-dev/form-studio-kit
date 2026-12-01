import assert from "node:assert/strict"
import { test } from "node:test"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { z } from "zod"
import { createFieldRegistry, defineField, parseFormDocument } from "form-studio-kit"
import { createFormDocument, FormEditor } from "form-studio-kit/editor"
import { builtInFields } from "form-studio-kit/renderer"
import { addField, deleteField, duplicateField, getPalette, updateField } from "../dist/editor/document-edits.js"

test("makes all built-in fields addable with schema-valid initial configuration", () => {
  const initial = createFormDocument()
  assert.equal(initial.title, "Untitled form")
  assert.deepEqual(initial.fields, [])

  const palette = getPalette(builtInFields)
  assert.deepEqual(palette.map(item => item.type), ["text", "email", "number", "select", "checkbox", "date", "textarea", "radio", "multiSelect"])
  const built = palette.reduce((document, item) => (
    addField(document, item.type, item.label, item.config).document
  ), initial)
  assert.equal(parseFormDocument(built, builtInFields).success, true)
  assert.deepEqual(initial.fields, [])
})

test("builds and previews an onboarding form from editor operations", () => {
  const empty = createFormDocument("Team onboarding")
  const initial = renderToStaticMarkup(createElement(FormEditor, { document: empty, onChange: () => {} }))
  assert.match(initial, /Add Email/)
  assert.match(initial, /Choose a field from the palette/)

  const withText = addField(empty, "text", "Text", {}).document
  const first = withText.fields[0]
  const edited = updateField(withText, {
    ...first, label: "Full name", name: "fullName", required: true, config: { placeholder: "Your full name" },
  }, builtInFields)
  assert.equal(edited.success, true)
  const withEmail = addField(edited.document, "email", "Work email", {}).document
  const duplicate = duplicateField(withEmail, withEmail.fields[1].id)
  assert.notEqual(duplicate.selectedId, withEmail.fields[1].id)
  assert.equal(duplicate.document.fields[2].name, "email-2")
  assert.notEqual(duplicate.document.fields[1].config, duplicate.document.fields[2].config)

  const removed = deleteField(duplicate.document, duplicate.selectedId)
  assert.equal(removed.selectedId, withEmail.fields[1].id)
  assert.equal(parseFormDocument(removed.document, builtInFields).success, true)
  const html = renderToStaticMarkup(createElement(FormEditor, { document: removed.document, onChange: () => {} }))
  assert.match(html, /<h2[^>]*>Live preview<\/h2><form/)
  assert.match(html, /type="text" placeholder="Your full name"[^>]* name="fullName"/)
  assert.match(html, /type="email"[^>]* name="email"/)
  assert.doesNotMatch(html, /Work email copy/)
})

test("refuses edits that would invalidate a saved document", () => {
  const original = addField(createFormDocument(), "number", "Team size", { min: 1, max: 50 }).document
  const draft = { ...original.fields[0], config: { min: 60, max: 50 } }
  const edited = updateField(original, draft, builtInFields)

  assert.equal(edited.success, false)
  assert.deepEqual(edited.issues[0].path, ["fields", 0, "config", "max"])
  assert.deepEqual(original.fields[0].config, { min: 1, max: 50 })
})

test("uses a custom field's registered initial config in the palette and preview", () => {
  const entry = {
    label: "Department",
    configSchema: z.strictObject({ caption: z.string().min(1) }),
    component: ({ config }) => createElement("output", null, config.caption),
    editableProperties: { caption: { label: "Caption", control: "text" } },
  }
  const registry = createFieldRegistry({
    department: defineField({ ...entry, initialConfig: { caption: "Your department" } }),
    incomplete: defineField(entry),
  })
  const palette = getPalette(registry)
  assert.deepEqual(palette[0].config, { caption: "Your department" })
  assert.equal(palette[1].config, undefined)

  const { document } = addField(createFormDocument(), "department", "Department", palette[0].config)
  const html = renderToStaticMarkup(createElement(FormEditor, { document, registry, onChange: () => {} }))
  assert.match(html, /<output>Your department<\/output>/)
  assert.match(html, /<button[^>]*disabled=""[^>]*>Add Department<\/button>/)
})
