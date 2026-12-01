import assert from "node:assert/strict"
import { test } from "node:test"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { FormEditor } from "form-studio-kit/editor"
import { builtInFields } from "form-studio-kit/renderer"
import { deleteField, updateField } from "../dist/editor/document-edits.js"
import { closeEditGroup, createHistory, historyShortcut, reconcileHistory, recordEdit, stepHistory } from "../dist/editor/history.js"
import { moveField } from "../dist/editor/reorder.js"

const initial = {
  schemaVersion: 1,
  id: "onboarding",
  title: "Team onboarding",
  sections: [{ id: "profile", title: "Profile" }],
  fields: [
    { id: "name", type: "text", name: "fullName", label: "Name", config: {} },
    { id: "email", type: "email", name: "workEmail", label: "Work email", config: {} },
  ],
}

test("a field move and deletion each undo and redo in one step", () => {
  const moved = moveField(initial, "email", { sectionId: "profile", beforeId: undefined })
  const afterMove = recordEdit(createHistory(initial), { document: moved, selectedId: "email" }, "name")
  const deleted = deleteField(moved, "email")
  const afterDelete = recordEdit(afterMove, deleted, "email")
  assert.equal(afterDelete.past.length, 2)

  const restoreField = stepHistory(afterDelete, "undo")
  assert.equal(restoreField.present.document, moved)
  assert.equal(restoreField.present.selectedId, "email")
  const restorePosition = stepHistory(restoreField, "undo")
  assert.equal(restorePosition.present.document, initial)
  assert.equal(restorePosition.present.selectedId, "name")
  assert.equal(stepHistory(restorePosition, "undo"), undefined)

  const redoMove = stepHistory(restorePosition, "redo")
  assert.equal(redoMove.present.document, moved)
  assert.equal(redoMove.present.selectedId, "email")
  assert.equal(stepHistory(redoMove, "redo").present.document, deleted.document)
})

test("groups valid changes to a property and keeps every change in the controlled document", () => {
  let history = createHistory(initial)
  for (const label of ["Full", "Full ", "Full name"]) {
    const current = history.present.document
    const edited = updateField(current, { ...current.fields[0], label }, builtInFields)
    assert.equal(edited.success, true)
    history = recordEdit(history, { document: edited.document, selectedId: "name" }, "name", "label:name")
    assert.equal(history.present.document.fields[0].label, label)
  }

  assert.equal(history.past.length, 1)
  const undone = stepHistory(history, "undo")
  assert.equal(undone.present.document.fields[0].label, "Name")
  assert.equal(stepHistory(undone, "redo").present.document.fields[0].label, "Full name")
})

test("blur closes a property edit, and a new edit after undo clears redo", () => {
  const starting = createHistory(initial)
  const first = recordEdit(starting, { document: { ...initial, title: "One" }, selectedId: "name" }, "name", "form:title")
  const closed = closeEditGroup({ confirmed: first, pending: undefined }).confirmed
  const second = recordEdit(closed, { document: { ...initial, title: "Two" }, selectedId: "name" }, "name", "form:title")
  assert.equal(second.past.length, 2)
  const undone = stepHistory(second, "undo")
  assert.equal(undone.present.document.title, "One")

  const branched = recordEdit(undone, { document: { ...initial, title: "New change" }, selectedId: "name" }, "name", "form:title")
  assert.equal(stepHistory(branched, "redo"), undefined)
  assert.equal(branched.past.length, 2)
})

test("acknowledges the host's document and resets history for an external replacement", () => {
  const confirmed = createHistory(initial)
  const next = { ...initial, title: "Edited" }
  const pending = recordEdit(confirmed, { document: next, selectedId: "name" }, "name", "form:title")
  const staged = { confirmed, pending }
  assert.equal(reconcileHistory(staged, initial), staged)
  assert.equal(reconcileHistory(staged, initial).confirmed.past.length, 0)

  const blurred = closeEditGroup(staged)
  const accepted = reconcileHistory(blurred, next)
  assert.equal(accepted.pending, undefined)
  assert.equal(accepted.confirmed.past.length, 1)
  assert.equal(accepted.confirmed.group, undefined)
  const replaced = reconcileHistory(accepted, { ...initial, title: "Host replacement" })
  assert.equal(replaced.confirmed.past.length, 0)
  assert.equal(replaced.confirmed.present.document.title, "Host replacement")
})

test("bounds the undo history to the most recent 100 edits", () => {
  let history = createHistory(initial)
  for (let edit = 1; edit <= 105; edit++) {
    const document = { ...initial, title: String(edit) }
    history = recordEdit(history, { document, selectedId: "name" }, "name")
  }
  assert.equal(history.past.length, 100)
  assert.equal(history.past[0].document.title, "5")
})

test("recognizes editor shortcuts across platforms and ignores composition and Alt combinations", () => {
  const input = { key: "z", metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, isComposing: false }
  assert.equal(historyShortcut({ ...input, metaKey: true }), "undo")
  assert.equal(historyShortcut({ ...input, ctrlKey: true }), "undo")
  assert.equal(historyShortcut({ ...input, metaKey: true, key: "Z", shiftKey: true }), "redo")
  assert.equal(historyShortcut({ ...input, ctrlKey: true, key: "y" }), "redo")
  assert.equal(historyShortcut({ ...input, metaKey: true, key: "y" }), undefined)
  assert.equal(historyShortcut({ ...input, ctrlKey: true, altKey: true }), undefined)
  assert.equal(historyShortcut({ ...input, ctrlKey: true, isComposing: true }), undefined)
})

test("renders named history buttons with shortcuts and an initially empty history", () => {
  const html = renderToStaticMarkup(createElement(FormEditor, { document: initial, onChange: () => {} }))
  assert.match(html, /role="group" aria-label="Edit history"/)
  assert.match(html, /aria-disabled="true" aria-keyshortcuts="Control\+Z Meta\+Z"[^>]*>Undo/)
  assert.match(html, /aria-disabled="true" aria-keyshortcuts="Control\+Shift\+Z Meta\+Shift\+Z Control\+Y"[^>]*>Redo/)
})
