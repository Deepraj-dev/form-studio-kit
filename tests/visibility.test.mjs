import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { parseFormDocument } from "form-studio-kit"
import { builtInFields, FormRenderer } from "form-studio-kit/renderer"
import { deleteField, duplicateField, updateField } from "../dist/editor/document-edits.js"
import { VisibilityProperties } from "../dist/editor/VisibilityProperties.js"
import { resolveVisibleGroups, submitFields, validateFields } from "../dist/renderer/submission.js"
import { visibleFieldIds } from "../dist/visibility.js"

const fixture = JSON.parse(readFileSync(new URL("./fixtures/conditional-onboarding.json", import.meta.url)))

test("reveals and validates Company name for Business, then omits its draft when hidden", () => {
  const parsed = parseFormDocument(fixture, builtInFields)
  assert.equal(parsed.success, true)
  const document = parsed.document
  const drafts = new Map()
  const submitted = []
  const onSubmit = values => submitted.push(values)

  function submit() {
    const fields = resolveVisibleGroups(document, builtInFields, drafts).flatMap(group => group.fields)
    return submitFields(fields, onSubmit)
  }

  assert.equal(submit(), undefined)
  assert.deepEqual(submitted.at(-1), { accountType: "personal" })

  drafts.set("account", { type: "select", value: "business" })
  const shown = resolveVisibleGroups(document, builtInFields, drafts).flatMap(group => group.fields)
  assert.deepEqual([...validateFields(shown)], [["company-name", "Company name is required."]])
  assert.equal(submit(), "company-name")
  assert.equal(submitted.length, 1)

  drafts.set("company-name", { type: "text", value: "Acme" })
  assert.equal(submit(), undefined)
  assert.deepEqual(submitted.at(-1), { accountType: "business", companyName: "Acme" })

  drafts.set("account", { type: "select", value: "personal" })
  assert.equal(submit(), undefined)
  assert.deepEqual(submitted.at(-1), { accountType: "personal" })

  drafts.set("account", { type: "select", value: "business" })
  assert.equal(submit(), undefined)
  assert.deepEqual(submitted.at(-1), { accountType: "business", companyName: "Acme" })
})

test("the standalone renderer hides the Company details section until Business is selected", () => {
  const render = document => renderToStaticMarkup(createElement(FormRenderer, { document, onSubmit: () => {} }))
  const hidden = render(fixture)
  assert.match(hidden, /name="accountType"/)
  assert.doesNotMatch(hidden, /Company details|name="companyName"/)

  const business = structuredClone(fixture)
  business.fields[0].config.defaultValue = "business"
  assert.match(render(business), /<legend>Company details<\/legend>.*required=""[^>]*name="companyName"/)
})

test("cascades visibility through visible sources and compares answer types exactly", () => {
  const fields = [
    { id: "negated", showWhen: { fieldId: "detail", operator: "notEquals", value: "blocked" } },
    { id: "detail", showWhen: { fieldId: "source", operator: "equals", value: false } },
    { id: "zero", showWhen: { fieldId: "number", operator: "equals", value: 0 } },
    { id: "zero-string", showWhen: { fieldId: "number", operator: "equals", value: "0" } },
    { id: "number" },
    { id: "source" },
  ]
  const values = new Map([["source", true], ["detail", "saved"], ["number", 0]])
  assert.deepEqual(new Set(visibleFieldIds(fields, values)), new Set(["source", "number", "zero"]))
  values.set("source", false)
  assert.deepEqual(new Set(visibleFieldIds(fields, values)), new Set(["source", "number", "zero", "detail", "negated"]))
})

test("rejects self-references, missing sources, cycles, and non-scalar comparison values", () => {
  const cases = [
    [{ fieldId: "company-name", operator: "equals", value: null }, /depend on itself/],
    [{ fieldId: "missing", operator: "equals", value: null }, /Unknown visibility source/],
  ]
  for (const [showWhen, message] of cases) {
    const candidate = structuredClone(fixture)
    candidate.fields[1].showWhen = showWhen
    const result = parseFormDocument(candidate, builtInFields)
    assert.equal(result.success, false)
    assert.deepEqual(result.issues[0].path, ["fields", 1, "showWhen", "fieldId"])
    assert.match(result.issues[0].message, message)
  }

  const candidate = structuredClone(fixture)
  candidate.fields[0].showWhen = { fieldId: "company-name", operator: "equals", value: "Acme" }
  const cycle = parseFormDocument(candidate, builtInFields)
  assert.equal(cycle.success, false)
  assert.deepEqual(cycle.issues.map(issue => issue.path), [
    ["fields", 0, "showWhen", "fieldId"],
    ["fields", 1, "showWhen", "fieldId"],
  ])
  assert.ok(cycle.issues.every(issue => /cycle/.test(issue.message)))

  const malformed = structuredClone(fixture)
  malformed.fields[1].showWhen.value = { code: "business" }
  const invalid = parseFormDocument(malformed, builtInFields)
  assert.equal(invalid.success, false)
  assert.deepEqual(invalid.issues[0].path, ["fields", 1, "showWhen", "value"])
})

test("offers select option labels in the rule editor and prevents choosing a dependent as a source", () => {
  const render = field => renderToStaticMarkup(createElement(VisibilityProperties, {
    fields: fixture.fields, field, onChange: () => {},
  }))
  const dependent = render(fixture.fields[1])
  assert.match(dependent, /role="combobox"[^>]*><span>Account type \(accountType\)<\/span>/)
  assert.match(dependent, /role="combobox"[^>]*><span>Business<\/span>/)
  const source = render(fixture.fields[0])
  assert.match(source, /Show based on<button[^>]*role="combobox"[^>]*><span>Always visible<\/span>/)
  assert.match(source, /Add an independent field to use its answer here/)

  const edit = updateField(fixture, {
    ...fixture.fields[1],
    showWhen: { fieldId: "account", operator: "notEquals", value: "personal" },
  }, builtInFields)
  assert.equal(edit.success, true)
  assert.equal(edit.document.fields[1].showWhen.operator, "notEquals")
})

test("copies rules with duplicated fields and removes dangling conditions in one deletion", () => {
  const duplicate = duplicateField(fixture, "company-name")
  const copy = duplicate.document.fields[2]
  assert.deepEqual(copy.showWhen, fixture.fields[1].showWhen)
  assert.notEqual(copy.showWhen, fixture.fields[1].showWhen)

  const deleted = deleteField(duplicate.document, "account")
  assert.ok(deleted.document.fields.every(field => !Object.hasOwn(field, "showWhen")))
  assert.equal(parseFormDocument(deleted.document, builtInFields).success, true)
})
