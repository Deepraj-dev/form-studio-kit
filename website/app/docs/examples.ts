export const editorCode = `import { useState } from "react"
import { createFormDocument, FormEditor } from "form-studio-kit/editor"
import "form-studio-kit/editor/styles.css"

export function Editor() {
  const [document, setDocument] = useState(() =>
    createFormDocument("Team onboarding")
  )

  return <FormEditor document={document} onChange={setDocument} />
}`

export const rendererCode = `import { importFormDocument } from "form-studio-kit"
import { builtInFields, FormRenderer } from "form-studio-kit/renderer"
import "form-studio-kit/renderer/styles.css"

export function SavedForm({ json }: { json: string }) {
  const result = importFormDocument(json, builtInFields)
  if (!result.success) {
    return <p role="alert">{result.issues.map(issue => issue.message).join(" ")}</p>
  }
  return <FormRenderer document={result.document} onSubmit={console.log} />
}`

export const customCode = `import { z } from "zod"
import { createFieldRegistry, defineField } from "form-studio-kit"
import { builtInFields } from "form-studio-kit/renderer"
import { Input } from "form-studio-kit/controls"

const rating = defineField({
  label: "Rating",
  configSchema: z.strictObject({ max: z.number().int().min(1) }),
  initialConfig: { max: 5 },
  editableProperties: { max: { label: "Maximum", control: "number" } },
  getDefaultValue: () => 1,
  validate: (value, { max }) =>
    typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max
      ? undefined
      : \`Choose a score from 1 to \${max}.\`,
  component: ({ inputId, name, config, value, onChange, required, invalid, errorId }) => (
    <Input
      id={inputId}
      name={name}
      type="number"
      min={1}
      max={config.max}
      value={typeof value === "number" ? value : ""}
      onChange={event => onChange(event.currentTarget.value === "" ? null : event.currentTarget.valueAsNumber)}
      required={required}
      aria-invalid={invalid || undefined}
      aria-describedby={errorId}
    />
  ),
})

export const registry = createFieldRegistry({ ...builtInFields, rating })`

export const documentCode = `import {
  FORM_SCHEMA_VERSION, createId, exportFormDocument,
  importFormDocument, parseFormDocument,
} from "form-studio-kit"
import { builtInFields } from "form-studio-kit/renderer"

const draft = {
  schemaVersion: FORM_SCHEMA_VERSION,
  id: createId(),
  title: "Contact details",
  fields: [{
    id: createId(), type: "email", name: "email",
    label: "Email", config: {},
  }],
}

const result = parseFormDocument(draft, builtInFields)
if (result.success) {
  const json = exportFormDocument(result.document)
  const reopened = importFormDocument(json, builtInFields)
  if (reopened.success) console.log(reopened.document)
}`

export const schemaCode = `{
  "schemaVersion": 1,
  "id": "team-onboarding",
  "title": "Team onboarding",
  "fields": [{
    "id": "email",
    "type": "email",
    "name": "workEmail",
    "label": "Work email",
    "required": true,
    "config": {}
  }]
}`

