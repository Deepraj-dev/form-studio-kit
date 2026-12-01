import { z } from "zod"
import { createFieldRegistry, defineField, parseFormDocument } from "react-studio-kit"
import { builtInFields } from "react-studio-kit/renderer"

const score = defineField({
  label: "Score",
  configSchema: z.strictObject({ max: z.number().int().positive() }),
  initialConfig: { max: 5 },
  editableProperties: { max: { label: "Maximum score", control: "number" } },
  getDefaultValue: () => 3,
  validate: (value, { max }) => typeof value === "number" && value >= 1 && value <= max
    ? undefined : `Enter a score from 1 to ${max}.`,
  component: ({ config, inputId, name, value, required, invalid, errorId, onChange }) => (
    <input id={inputId} name={name} type="number" min={1} max={config.max} required={required}
      aria-invalid={invalid || undefined} aria-describedby={errorId}
      value={typeof value === "number" ? value : ""}
      onChange={event => {
        const number = event.currentTarget.valueAsNumber
        onChange(Number.isFinite(number) ? number : null)
      }} />
  ),
})

export const registry = createFieldRegistry({ ...builtInFields, score })

const parsed = parseFormDocument({
  schemaVersion: 1,
  id: "consumer-onboarding",
  title: "Consumer onboarding",
  sections: [{ id: "contact", title: "Contact" }, { id: "profile", title: "Profile" }],
  fields: [
    { id: "email", type: "email", name: "workEmail", label: "Work email", required: true, sectionId: "contact", config: {} },
    { id: "score", type: "score", name: "profileScore", label: "Profile score", sectionId: "contact", config: { max: 5 } },
  ],
}, registry)

if (!parsed.success) throw new Error(JSON.stringify(parsed.issues))
export const onboarding = parsed.document
