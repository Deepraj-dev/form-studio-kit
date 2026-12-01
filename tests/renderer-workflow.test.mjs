import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { createFieldRegistry, defineField, exportFormDocument, importFormDocument, parseFormDocument } from "form-studio-kit"
import { builtInFields, FormRenderer } from "form-studio-kit/renderer"
import { duplicateField, deleteField } from "../dist/editor/document-edits.js"
import { resolveSubmissionErrors } from "../dist/renderer/submission-errors.js"
import { resolveVisibleGroups, submissionValues, validateFields } from "../dist/renderer/submission.js"
import { createDrafts, snapshotValues } from "../dist/renderer/values.js"
import { z } from "zod"

const fixture = JSON.parse(readFileSync(new URL("./fixtures/application-workflow.json", import.meta.url), "utf8"))
const application = parseFormDocument(fixture, builtInFields)
assert.equal(application.success, true)
const { document } = application
const resolveFields = (values, form = document) => resolveVisibleGroups(form, builtInFields, createDrafts(form, values))
  .flatMap(group => group.fields)

test("prefill preserves false, zero and empty answers, and draft recovery does not submit hidden fields", () => {
  const published = {
    ...document,
    fields: [...document.fields,
      { id: "approved", type: "checkbox", name: "approved", label: "Approved", config: { defaultValue: true } },
      { id: "count", type: "number", name: "count", label: "Count", config: { defaultValue: 2 } },
    ],
  }
  const interests = []
  const values = { organization: "", teamSize: null, interests, notes: "Keep this draft", approved: false, count: 0, unrelated: "ignore" }
  const drafts = createDrafts(published, values)
  interests.push("integration")
  const snapshot = snapshotValues(published, builtInFields, drafts)
  assert.deepEqual(snapshot, { organization: "", teamSize: null, interests: [], notes: "Keep this draft", startsOn: null, endsOn: null, approved: false, count: 0 })
  assert.equal(Object.hasOwn(submissionValues(resolveFields(snapshot, published)), "notes"), false)
  assert.equal(submissionValues(resolveFields({ ...snapshot, interests: ["integration"] }, published)).notes, "Keep this draft")
  assert.equal(snapshotValues(published, builtInFields, createDrafts(published, { count: Infinity })).count, 2)
})

test("all three new field kinds round-trip with a comparison and option visibility", () => {
  const imported = importFormDocument(exportFormDocument(document), builtInFields)
  assert.deepEqual(imported, application)

  const valid = { organization: "Test team", teamSize: "large", interests: ["integration", "styling"],
    startsOn: "2027-01-15", endsOn: "2027-01-16", notes: "Include this" }
  assert.equal(validateFields(resolveFields(valid)).size, 0)
  const answers = submissionValues(resolveFields(valid))
  assert.deepEqual(answers.interests, ["integration", "styling"])
  assert.equal(answers.notes, "Include this")

  for (const interests of [["unknown"], ["integration", "integration"], null]) {
    assert.equal(validateFields(resolveFields({ ...valid, interests })).get("interests"), "Choose available options.")
  }
  assert.equal(validateFields(resolveFields({ ...valid, teamSize: "unknown" })).get("team-size"), "Choose an available option.")
  assert.equal(validateFields(resolveFields({ ...valid, notes: false })).get("notes"), "Enter text.")
  const required = { ...document, fields: document.fields.map(field => field.id === "interests" ? { ...field, required: true } : field) }
  assert.equal(validateFields(resolveFields({ ...valid, interests: [] }, required)).get("interests"), "Interests is required.")

  const html = renderToStaticMarkup(createElement(FormRenderer, { document, initialValues: valid, onSubmit() {} }))
  assert.match(html, /type="radio"[^>]*value="large"[^>]*checked|type="radio"[^>]*checked[^>]*value="large"/)
  assert.match(html, /role="group"[^>]*aria-labelledby="[^"]+label-interests"/)
  assert.match(html, /<textarea[^>]*>Include this<\/textarea>/)
})

test("comparisons skip hidden or invalid sources and validate valid false and ordered date values", () => {
  const valid = { startsOn: "2027-01-15", endsOn: "2027-01-16" }
  assert.equal(validateFields(resolveFields({ ...valid, endsOn: "2027-01-15" })).get("end"), "End date must be after Start date.")
  assert.equal(validateFields(resolveFields({ ...valid, startsOn: "invalid" })).has("end"), false)

  const hidden = { ...document, fields: document.fields.map(field => field.id === "start" ? {
    ...field, showWhen: { fieldId: "team-size", operator: "equals", value: "large" }
  } : field) }
  assert.equal(validateFields(resolveFields({ ...valid, endsOn: "2027-01-14" }, hidden)).has("end"), false)

  const booleans = { ...document, fields: [
    { id: "first", name: "first", label: "First", type: "checkbox", config: {} },
    { id: "second", name: "second", label: "Second", type: "checkbox", config: {}, validateWith: { fieldId: "first", operator: "equals" } },
  ] }
  assert.equal(validateFields(resolveFields({ first: false, second: true }, booleans)).get("second"), "Second must match First.")
  assert.equal(validateFields(resolveFields({ first: false, second: false }, booleans)).size, 0)
})

test("comparison references survive duplication and are cleared after deleting the source", () => {
  const copy = duplicateField(document, "end")
  assert.ok(copy)
  assert.deepEqual(copy.document.fields.find(field => field.id === copy.selectedId).validateWith, { fieldId: "start", operator: "after" })
  const deleted = deleteField(copy.document, "start")
  assert.ok(deleted.document.fields.every(field => !field.validateWith))
  assert.equal(parseFormDocument(deleted.document, builtInFields).success, true)
  const invalid = structuredClone(document)
  invalid.fields.find(field => field.id === "end").validateWith.fieldId = "organization"
  const result = parseFormDocument(invalid, builtInFields)
  assert.equal(result.success, false)
  assert.ok(result.issues.some(issue => issue.path.join(".").endsWith("validateWith.operator")))
})

test("step layout preserves the old default and skips empty sections", () => {
  const withEmpty = { ...document, sections: [{ id: "empty", title: "Empty section" }, ...document.sections] }
  const render = layout => renderToStaticMarkup(createElement(FormRenderer, { document: withEmpty, layout, onSubmit() {} }))
  assert.match(render("steps"), /Step 1 of 2/)
  assert.match(render("steps"), />Next<\/button>/)
  assert.doesNotMatch(render("steps"), /data-field-id="start"|Empty section/)
  assert.match(render(undefined), /data-field-id="start"/)
  assert.match(render(undefined), />Submit<\/button>/)
})

test("server errors use submitted field names and unknown fields become a form error", () => {
  const fields = resolveFields({})
  assert.deepEqual(resolveSubmissionErrors({ fieldErrors: { organization: "Already registered" } }, fields), {
    fields: [{ id: "organization", name: "organization", message: "Already registered" }], message: undefined,
  })
  assert.deepEqual(resolveSubmissionErrors({ formError: "Try again", fieldErrors: { notes: "Hidden" } }, fields), {
    fields: [], message: "Try again",
  })
  assert.match(resolveSubmissionErrors({ fieldErrors: { notes: "Hidden" } }, fields).message, /server rejected/)
  assert.deepEqual(resolveSubmissionErrors({ fieldErrors: { organization: " " } }, fields), { fields: [], message: undefined })
  assert.deepEqual(resolveSubmissionErrors(42, fields), { fields: [], message: undefined })
  const inherited = Object.create({ organization: "Inherited error" })
  assert.deepEqual(resolveSubmissionErrors({ fieldErrors: inherited }, fields), { fields: [], message: undefined })
})

test("custom array answers compare without regard to order while preserving repeated answers", () => {
  const registry = createFieldRegistry({ tags: defineField({
    label: "Tags", configSchema: z.strictObject({}), component: () => null,
    getDefaultValue: () => [],
  }) })
  const parsed = parseFormDocument({ schemaVersion: 1, id: "tags", title: "Tags", fields: [
    { id: "first", type: "tags", name: "first", label: "First", config: {} },
    { id: "second", type: "tags", name: "second", label: "Second", config: {},
      validateWith: { fieldId: "first", operator: "equals" } },
  ] }, registry)
  assert.equal(parsed.success, true)
  const form = parsed.document
  const errors = (first, second) => validateFields(resolveVisibleGroups(form, registry, createDrafts(form, { first, second }))
    .flatMap(group => group.fields))
  assert.equal(errors(["a", "b", "a"], ["b", "a", "a"]).size, 0)
  assert.equal(errors(["a", "b", "b"], ["a", "a", "b"]).get("second"), "Second must match First.")
})

test("builtin validation handles leap centuries, inclusive number limits and nonfinite drafts", () => {
  const form = { ...document, fields: [
    { id: "day", type: "date", name: "day", label: "Day", config: {} },
    { id: "amount", type: "number", name: "amount", label: "Amount", config: { min: -1, max: 1 } },
  ] }
  const errors = values => validateFields(resolveFields(values, form))
  assert.equal(errors({ day: "2000-02-29", amount: -1 }).size, 0)
  assert.equal(errors({ day: "0001-01-01", amount: 1 }).size, 0)
  assert.equal(errors({ day: "1900-02-29" }).get("day"), "Enter a valid date.")
  assert.equal(errors({ day: "0000-01-01" }).get("day"), "Enter a valid date.")
  assert.equal(errors({ amount: 1.01 }).get("amount"), "Enter a number of at most 1.")
  assert.equal(errors({ amount: -1.01 }).get("amount"), "Enter a number of at least -1.")
  const groups = resolveVisibleGroups(form, builtInFields, new Map([["amount", { type: "number", value: NaN }]]))
  assert.equal(validateFields(groups.flatMap(group => group.fields)).get("amount"), "Enter a valid number.")
})
