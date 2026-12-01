"use client"

import { z } from "zod"
import { FORM_SCHEMA_VERSION, createFieldRegistry, defineField, parseFormDocument } from "form-studio-kit"
import { Input } from "form-studio-kit/controls"
import { builtInFields } from "form-studio-kit/renderer"
import application from "../../../tests/fixtures/application-workflow.json"
import conditional from "../../../tests/fixtures/conditional-onboarding.json"
import builtIns from "../../../tests/fixtures/team-onboarding.json"
import legacy from "../../../tests/fixtures/legacy-onboarding-v0.json"

const rating = defineField({
  label: "Rating",
  configSchema: z.strictObject({ max: z.number().int().min(1) }),
  initialConfig: { max: 5 },
  editableProperties: { max: { label: "Maximum", control: "number" } },
  getDefaultValue: () => 1,
  validate: (value, { max }) =>
    typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max
      ? undefined
      : `Choose a score from 1 to ${max}.`,
  component: ({ inputId, name, config, value, onChange, required, invalid, errorId }) => (
    <Input id={inputId} name={name} type="number" min={1} max={config.max}
      value={typeof value === "number" ? value : ""}
      onChange={event => onChange(event.currentTarget.value === "" ? null : event.currentTarget.valueAsNumber)}
      required={required} aria-invalid={invalid || undefined} aria-describedby={errorId} />
  ),
})

export const playgroundRegistry = createFieldRegistry({ ...builtInFields, rating })

function loadExample(input: unknown) {
  const result = parseFormDocument(input, playgroundRegistry)
  if (!result.success) throw new Error(JSON.stringify(result.issues))
  return result.document
}

export const initialDocument = loadExample(conditional)
export const legacyJson = JSON.stringify(legacy, null, 2)

export const examples = [
  {
    value: "application", label: "Application workflow", document: loadExample(application),
    hint: "Try a prefilled, multi-step form. Save a draft, restore it, and submit to see a simulated server response.",
  },
  { value: "onboarding", label: "Team onboarding", document: initialDocument, hint: "Choose Business in the preview to reveal Company name." },
  { value: "built-ins", label: "All built-in fields", document: loadExample({
      ...builtIns, title: "All built-in fields",
      fields: [...builtIns.fields, ...application.fields.filter(field => ["textarea", "radio", "multiSelect"].includes(field.type))
        .map(({ sectionId, showWhen, ...field }) => ({ ...field, id: `extra-${field.id}`, name: `example_${field.name}` }))],
    }), hint: "Try email validation, checkbox defaults, and the date picker." },
  {
    value: "custom", label: "Custom rating field",
    document: loadExample({
      schemaVersion: FORM_SCHEMA_VERSION, id: "rating-example", title: "Custom rating field",
      fields: [{ id: "rating", type: "rating", name: "rating", label: "Experience rating", required: true, config: { max: 5 } }],
    }),
    hint: "Select Experience rating on the canvas and change its Maximum property. Try submitting a rating outside the configured range.",
  },
] as const
