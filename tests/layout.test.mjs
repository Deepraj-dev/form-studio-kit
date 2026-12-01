import assert from "node:assert/strict"
import { test } from "node:test"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { parseFormDocument } from "form-studio-kit"
import { FormEditor } from "form-studio-kit/editor"
import { builtInFields, FormRenderer } from "form-studio-kit/renderer"
import { addSection, deleteField, removeSection } from "../dist/editor/document-edits.js"
import { autoScroll, currentDestination, moveField, pointerDestination, stepDestination } from "../dist/editor/reorder.js"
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

test("every field can reach every keyboard slot without changing other fields or references", () => {
  const withRule = structuredClone(document)
  withRule.fields.find(field => field.id === "role").showWhen = { fieldId: "nickname", operator: "equals", value: "Sam" }
  const groups = groupFields(withRule)
  for (const field of withRule.fields) {
    const start = currentDestination(groups, field.id)
    let destination = start
    for (let index = 0; index < withRule.fields.length + groups.length; index++) {
      destination = stepDestination(groups, field.id, destination, -1)
    }
    let previous
    for (const [groupIndex, group] of groups.entries()) {
      const siblings = group.fields.filter(sibling => sibling.id !== field.id)
      for (let index = 0; index <= siblings.length; index++) {
        assert.deepEqual(destination, { sectionId: group.section?.id, beforeId: siblings[index]?.id })
        if (previous) assert.deepEqual(stepDestination(groups, field.id, destination, -1), previous)
        const moved = moveField(withRule, field.id, destination) ?? withRule
        const expected = ids(withRule).map(items => items.filter(id => id !== field.id))
        expected[groupIndex].splice(index, 0, field.id)
        assert.deepEqual(ids(moved), expected)
        assert.deepEqual(moved.fields.find(item => item.id === "role").showWhen, withRule.fields.find(item => item.id === "role").showWhen)
        assert.equal(parseFormDocument(moved, builtInFields).success, true)
        previous = destination
        destination = stepDestination(groups, field.id, destination, 1)
      }
    }
    assert.deepEqual(destination, previous)
  }
})

function sectionAt(sectionId, fieldIds, y, pickedId, inCanvas = true) {
  const canvas = {
    getRootNode: () => ({
      elementFromPoint: () => ({ closest: () => group }),
    }),
  }
  const group = {
    dataset: { fskGroup: sectionId },
    closest: () => inCanvas ? canvas : {},
    querySelectorAll: () => [...fieldIds, ""].map((fieldId, index) => ({
      dataset: { fskSlot: fieldId },
      getBoundingClientRect: () => ({ top: 20 + index * 50, height: 40 }),
    })),
  }
  return pointerDestination(canvas, 5, y, pickedId)
}

test("pointer drops work in row gaps, section padding, and empty sections", () => {
  const above = sectionAt("contact", ["email", "name"], 25, "name")
  assert.deepEqual(ids(moveField(document, "name", above)), [["nickname"], ["name", "email"], ["role"], []])

  const gap = sectionAt("contact", ["email", "name"], 65, "nickname")
  assert.deepEqual(ids(moveField(document, "nickname", gap)), [[], ["email", "nickname", "name"], ["role"], []])

  const below = sectionAt("profile", ["role"], 55, "email")
  const across = moveField(document, "email", below)
  assert.deepEqual(ids(across), [["nickname"], ["name"], ["role", "email"], []])
  assert.equal(across.fields.find(field => field.id === "email").sectionId, "profile")

  const end = sectionAt("empty", [], 30, "email")
  assert.deepEqual(ids(moveField(document, "email", end)), [["nickname"], ["name"], ["role"], ["email"]])
  assert.equal(moveField(document, "email", sectionAt("contact", ["email", "name"], 25, "email")), undefined)
  assert.equal(sectionAt("contact", ["name"], 55, "name", false), undefined)
  assert.equal(moveField(document, "email", { sectionId: "profile", beforeId: "name" }), undefined)
})

test("the gap between sections gives a stable insertion target", () => {
  const canvas = {
    getRootNode: () => ({ elementFromPoint: () => canvas }),
    closest: selector => selector === "[data-fsk-canvas]" ? canvas : null,
    querySelectorAll: () => [group("contact", 20, 100, "email"), group("profile", 120, 200, "role")],
  }
  function group(sectionId, top, bottom, fieldId) {
    return {
      dataset: { fskGroup: sectionId },
      closest: () => canvas,
      getBoundingClientRect: () => ({ top, bottom }),
      querySelectorAll: () => [{
        dataset: { fskSlot: fieldId },
        getBoundingClientRect: () => ({ top: top + 12, height: 40 }),
      }],
    }
  }
  assert.deepEqual(pointerDestination(canvas, 10, 103, "name"), { sectionId: "contact", beforeId: undefined })
  assert.deepEqual(pointerDestination(canvas, 10, 117, "name"), { sectionId: "profile", beforeId: "role" })
  assert.equal(pointerDestination(canvas, 10, 4, "name"), undefined)
})

test("drag auto-scroll uses the nearest scrollable element and falls back to the page at its limit", () => {
  const ownerDocument = { defaultView: { innerHeight: 500, innerWidth: 800 } }
  const makeScroller = (height, scrollHeight) => ({
    ownerDocument, clientHeight: height, scrollHeight, scrollTop: 0,
    getBoundingClientRect: () => ({ top: 100, bottom: 500, left: 50, right: 750 }),
    scrollBy({ top }) { this.scrollTop = Math.max(0, Math.min(scrollHeight - height, this.scrollTop + top)) },
  })
  const inner = makeScroller(400, 800)
  const page = makeScroller(500, 1000)
  ownerDocument.scrollingElement = page
  assert.equal(autoScroll([inner, page], 400, 250, 1), false)
  assert.equal(autoScroll([inner, page], 400, 495, 1), true)
  assert.ok(inner.scrollTop > 0)
  assert.equal(page.scrollTop, 0)
  inner.scrollTop = 400
  assert.equal(autoScroll([inner, page], 400, 495, 1), true)
  assert.ok(page.scrollTop > 0)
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
  assert.match(html, /<fieldset[^>]*><legend>Contact details<\/legend>.*name="email".*name="fullName".*<\/fieldset>/)
  assert.ok(html.indexOf("<legend>Contact details</legend>") < html.indexOf("<legend>Profile</legend>"))
  assert.doesNotMatch(html, /<legend>Other details<\/legend>/)
})


test("editor classes are additive and the embedded preview can be omitted", () => {
  const html = renderToStaticMarkup(createElement(FormEditor, {
    document,
    onChange() {},
    className: "custom-editor",
    classNames: { canvas: "custom-canvas", field: "custom-row", dragHandle: "custom-grip" },
    showPreview: false,
  }))
  assert.match(html, /class="fsk-editor custom-editor"/)
  assert.match(html, /class="fsk-editor__panel fsk-editor__canvas-panel custom-canvas"/)
  assert.match(html, /class="fsk-editor__field custom-row"/)
  assert.match(html, /fsk-editor__handle custom-grip/)
  assert.doesNotMatch(html, /Live preview/)
})

test("renderer class hooks preserve control styling and field identity", () => {
  const html = renderToStaticMarkup(createElement(FormRenderer, {
    document,
    onSubmit() {},
    className: "custom-form",
    classNames: { field: "custom-field", control: "custom-control", submit: "custom-submit" },
  }))
  assert.match(html, /class="fsk-form custom-form"/)
  assert.match(html, /class="custom-field" data-field-id="email" data-field-type="email"/)
  assert.match(html, /fsk-input custom-control/)
  assert.match(html, /fsk-button--primary custom-submit/)
})
