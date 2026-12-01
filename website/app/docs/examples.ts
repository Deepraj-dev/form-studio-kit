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

const rating = defineField({
  label: "Rating",
  configSchema: z.strictObject({ max: z.number().int().min(1) }),
  initialConfig: { max: 5 },
  editableProperties: { max: { label: "Maximum", control: "number" } },
  getDefaultValue: () => 1,
  component: ({ inputId, name, config, value, onChange, required, invalid, errorId }) => (
    <input
      id={inputId}
      name={name}
      type="range"
      min={1}
      max={config.max}
      value={typeof value === "number" ? value : 1}
      onChange={event => onChange(event.currentTarget.valueAsNumber)}
      required={required}
      aria-invalid={invalid || undefined}
      aria-describedby={errorId}
    />
  ),
})

export const registry = createFieldRegistry({ ...builtInFields, rating })`

export const api = [
  { name: "createFormDocument(title?)", entry: "/editor", description: "Creates an empty versioned document with a stable ID." },
  { name: "FormEditor", entry: "/editor", description: "Edits a host-controlled document. Use document and onChange to save changes, registry to extend field types, and onPreviewSubmit to inspect test submissions." },
  { name: "FormRenderer", entry: "/renderer", description: "Renders a parsed document. The onSubmit callback receives visible, validated answers keyed by submission name." },
  { name: "builtInFields", entry: "/renderer", description: "Registers text, email, number, select, checkbox, and date inputs." },
  { name: "defineField(definition)", entry: "root", description: "Infers component props and editable properties from a Zod 4 configuration schema." },
  { name: "createFieldRegistry(fields)", entry: "root", description: "Creates a typed registry of field definitions." },
  { name: "parseFormDocument(input, registry)", entry: "root", description: "Validates a decoded current-version document and returns a typed document or issues." },
  { name: "importFormDocument(json, registry)", entry: "root", description: "Decodes JSON, migrates supported older formats, and returns a typed document or issues." },
  { name: "exportFormDocument(document)", entry: "root", description: "Serializes a validated document as JSON." },
]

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

