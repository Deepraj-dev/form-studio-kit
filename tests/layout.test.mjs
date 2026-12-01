import assert from "node:assert/strict"
import { test } from "node:test"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { parseFormDocument } from "react-studio-kit"
import { FormEditor } from "react-studio-kit/editor"
import { builtInFields, FormRenderer } from "react-studio-kit/renderer"
import { addSection, deleteField, removeSection } from "../dist/editor/document-edits.js"
import { currentDestination, moveField, pointerDestination, stepDestination } from "../dist/editor/reorder.js"
import { groupFields } from "../dist/layout.js"

const document = {
  id: "onboarding",
  schemaVersion: 1,
  title: "Onboarding",
  sections: [
    { id: "contact", title: "Contact details" },
    { id: "profile", title: "Profile" },
    { id: "empty", title: "Other details" },
  ],
  fields: [
    { id: "email", name: "email", type: "email", label: "Email", config: {}, sectionId: "contact" },
    { id: "nickname", name: "nickname", type: "text", label: "Nickname", config: { defaultValue: "Sam" } },
    { id: "role", name: "role", type: "text", label: "Role", config: {}, sectionId: "profile" },
    { id: "name", name: "fullName", type: "text", label: "Name", config: {}, sectionId: "contact" },
  ],
}

const ids = doc => groupFields(doc).map(group => group.fields.map(field => field.id))

test("validates section IDs and references while keeping field IDs globally unique", () => {
  const good = parseFormDocument(document, builtInFields)
  assert.equal(good.success, true)
  assert.deepEqual(good.document, document)

  const invalid = structuredClone(document)
  invalid.sections[1].id = "onboarding"
  invalid.sections[2].id = "contact"
  invalid.fields[0].id = "contact"
  const result = parseFormDocument(invalid, builtInFields)
  assert.equal(result.success, false)
  assert.deepEqual(result.issues.map(issue => issue.path), [
    ["sections", 1, "id"],
    ["sections", 2, "id"],
    ["fields", 0, "id"],
    ["fields", 2, "sectionId"],
  ])
})

test("keyboard destinations cover moves within a section, across its boundary, and into an empty section", () => {
  const groups = groupFields(document)
  const start = currentDestination(groups, "name")
  assert.deepEqual(start, { sectionId: "contact", beforeId: undefined })

  const previous = stepDestination(groups, "name", start, -1)
  const reordered = moveField(document, "name", previous)
  assert.deepEqual(ids(reordered), [["nickname"], ["name", "email"], ["role"], []])
  assert.equal(reordered.fields.find(field => field.id === "name").name, "fullName")

  const reorderedGroups = groupFields(reordered)
  const cross = stepDestination(reorderedGroups, "name", currentDestination(reorderedGroups, "name"), -1)
  const unsectioned = moveField(reordered, "name", cross)
  assert.deepEqual(ids(unsectioned), [["nickname", "name"], ["email"], ["role"], []])
  assert.equal(Object.hasOwn(unsectioned.fields.find(field => field.id === "name"), "sectionId"), false)

  const emptySection = stepDestination(groups, "role", currentDestination(groups, "role"), 1)
  assert.deepEqual(ids(moveField(document, "role", emptySection)), [["nickname"], ["email", "name"], [], ["role"]])
  assert.equal(moveField(document, "name", start), undefined)
  assert.deepEqual(ids(document), [["nickname"], ["email", "name"], ["role"], []])
})

function slotAt(sectionId, fieldId, nextId, y, inCanvas = true) {
  const canvas = {
    getRootNode: () => ({
      elementFromPoint: () => ({ closest: () => slot }),
    }),
  }
  const slot = {
    dataset: { rskSection: sectionId, rskSlot: fieldId },
    getBoundingClientRect: () => ({ top: 20, height: 40 }),
    closest: () => inCanvas ? canvas : {},
    nextElementSibling: { getAttribute: () => nextId },
  }
  return pointerDestination(canvas, 5, y)
}

test("pointer hit targets place fields above or below rows and allow drops into empty sections", () => {
  const above = slotAt("contact", "email", "name", 25)
  assert.deepEqual(ids(moveField(document, "name", above)), [["nickname"], ["name", "email"], ["role"], []])

  const below = slotAt("profile", "role", "", 55)
  const across = moveField(document, "email", below)
  assert.deepEqual(ids(across), [["nickname"], ["name"], ["role", "email"], []])
  assert.equal(across.fields.find(field => field.id === "email").sectionId, "profile")

  const end = slotAt("empty", "", "", 30)
  assert.deepEqual(ids(moveField(document, "email", end)), [["nickname"], ["name"], ["role"], ["email"]])
  assert.equal(slotAt("contact", "name", "", 55, false), undefined)
  assert.equal(moveField(document, "email", { sectionId: "profile", beforeId: "name" }), undefined)
})

test("removing a section keeps its fields and deletion chooses the next visual field", () => {
  const added = addSection(document)
  assert.equal(added.document.sections.at(-1).id, added.sectionId)
  assert.equal(added.document.sections.length, 4)
  const removed = removeSection(document, "contact")
  assert.deepEqual(ids(removed), [["nickname", "email", "name"], ["role"], []])
  assert.equal(parseFormDocument(removed, builtInFields).success, true)
  assert.equal(deleteField(document, "email").selectedId, "name")
})

test("the editor exposes reorder controls and the standalone renderer follows visual section order", () => {
  const editor = renderToStaticMarkup(createElement(FormEditor, { document, onChange: () => {} }))
  assert.match(editor, /Add fields to/)
  assert.match(editor, /aria-label="Reorder Email" aria-describedby="[^"]+" aria-pressed="false"/)
  assert.match(editor, /press Space or Enter to pick up a field/)
  assert.match(editor, /Remove section Contact details/)

  const html = renderToStaticMarkup(createElement(FormRenderer, { document, onSubmit: () => {} }))
  assert.ok(html.indexOf('name="nickname"') < html.indexOf("<legend>Contact details</legend>"))
  assert.match(html, /<fieldset><legend>Contact details<\/legend>.*name="email".*name="fullName".*<\/fieldset>/)
  assert.ok(html.indexOf("<legend>Contact details</legend>") < html.indexOf("<legend>Profile</legend>"))
  assert.doesNotMatch(html, /<legend>Other details<\/legend>/)
})
