import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { z } from "zod"
import { createFieldRegistry, defineField, parseFormDocument } from "form-studio-kit"
import { FormRenderer, builtInFields } from "form-studio-kit/renderer"
import { resolveFields, submitFields, validateFields } from "../dist/renderer/submission.js"

const fixture = JSON.parse(readFileSync(new URL("./fixtures/team-onboarding.json", import.meta.url), "utf8"))

test("renders a parsed onboarding form with named controls, labels, and defaults", () => {
  const result = parseFormDocument(fixture, builtInFields)
  assert.equal(result.success, true)
  const html = renderToStaticMarkup(createElement(FormRenderer, {
    document: result.document,
    onSubmit: () => assert.fail("Rendering must not submit the form"),
  }))

  for (const field of fixture.fields) {
    assert.match(html, new RegExp(`for="[^"]+-field-${field.id}"`))
    assert.match(html, new RegExp(`id="[^"]+-field-${field.id}"`))
    assert.match(html, new RegExp(`name="${field.name}"`))
  }
  assert.match(html, /<form aria-labelledby="([^"]+)" noValidate="" class="fsk-form"><h2 id="\1" tabindex="-1">Team onboarding/)
  assert.match(html, /type="text"[^>]*value="Avery Patel"/)
  assert.match(html, /required="" type="email" placeholder="you@example.com"/)
  assert.match(html, /type="number" step="any" min="1" max="100"[^>]*value="8"/)
  assert.match(html, /role="combobox"[^>]*><span>Business<\/span>/)
  assert.doesNotMatch(html, /<select/)
  assert.match(html, /type="checkbox"[^>]*checked=""/)
  assert.match(html, /placeholder="YYYY-MM-DD"[^>]*value="2027-01-15"/)
  assert.match(html, /aria-label="Open calendar"/)
})

test("blocks an invalid onboarding submission and delivers typed values after correction", () => {
  const result = parseFormDocument(fixture, builtInFields)
  assert.equal(result.success, true)
  const drafts = new Map([["work-email", { type: "email", value: "invalid" }]])
  const submissions = []
  const onSubmit = values => submissions.push(values)
  const invalidFields = resolveFields(result.document.fields, builtInFields, drafts)

  assert.deepEqual([...validateFields(invalidFields)], [["work-email", "Enter a valid email address."]])
  assert.equal(submitFields(invalidFields, onSubmit), "work-email")
  assert.deepEqual(submissions, [])

  drafts.set("work-email", { type: "email", value: "avery@example.com" })
  assert.equal(submitFields(resolveFields(result.document.fields, builtInFields, drafts), onSubmit), undefined)
  assert.deepEqual(submissions, [{
    fullName: "Avery Patel",
    workEmail: "avery@example.com",
    teamSize: 8,
    accountType: "business",
    updates: true,
    startDate: "2027-01-15",
  }])
})

test("links an invalid control to its accessible error description", () => {
  const html = renderToStaticMarkup(createElement(builtInFields.email.component, {
    inputId: "email",
    name: "workEmail",
    config: {},
    required: true,
    invalid: true,
    errorId: "email-error",
    value: "invalid",
    onChange: () => {},
  }))
  assert.match(html, /id="email"/)
  assert.match(html, /aria-invalid="true"/)
  assert.match(html, /aria-describedby="email-error"/)
})

test("rejects invalid saved default values and ambiguous select options", () => {
  const cases = [
    [1, { defaultValue: "invalid" }, "defaultValue"],
    [2, { defaultValue: 0, min: 1 }, "defaultValue"],
    [3, { options: [{ label: "First", value: "same" }, { label: "Second", value: "same" }] }, "options"],
    [3, { defaultValue: "missing", options: [{ label: "First", value: "first" }] }, "defaultValue"],
    [5, { defaultValue: "2027-02-30" }, "defaultValue"],
  ]
  for (const [index, config, property] of cases) {
    const input = structuredClone(fixture)
    input.fields[index].config = config
    const result = parseFormDocument(input, builtInFields)
    assert.equal(result.success, false)
    assert.deepEqual(result.issues[0].path, ["fields", index, "config", property])
  }
})

test("renders a custom component with its default and accessible input props", () => {
  const comment = defineField({
    label: "Comment",
    configSchema: z.strictObject({ initial: z.string() }),
    getDefaultValue: config => config.initial,
    component: props => createElement("textarea", {
      id: props.inputId,
      name: props.name,
      required: props.required,
      "aria-invalid": props.invalid || undefined,
      "aria-describedby": props.errorId,
      value: props.value,
      onChange: event => props.onChange(event.currentTarget.value),
    }),
  })
  const registry = createFieldRegistry({ ...builtInFields, comment })
  const input = structuredClone(fixture)
  input.fields.push({
    id: "notes", type: "comment", name: "notes", label: "Notes", required: true,
    config: { initial: "Call after lunch" },
  })
  const result = parseFormDocument(input, registry)
  assert.equal(result.success, true)
  const html = renderToStaticMarkup(createElement(FormRenderer, {
    document: result.document, registry, onSubmit: () => {},
  }))
  assert.match(html, /<label for="([^"]+-field-notes)">Notes.*<textarea id="\1" name="notes" required="">Call after lunch/)
})
