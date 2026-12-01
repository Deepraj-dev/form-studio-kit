# React Studio Kit

React Studio Kit is a TypeScript SDK for embedding a visual form builder in React. The visual editor builds versioned form documents that you can save and pass to the standalone renderer.

## Develop locally

Use Node.js 24 and npm.

```sh
npm ci
npm test
npm run build
```

## Embed the form editor

```tsx
import { useState } from "react"
import { createFormDocument, FormEditor } from "react-studio-kit/editor"
import "react-studio-kit/editor/styles.css"

export function OnboardingEditor() {
  const [document, setDocument] = useState(() => createFormDocument("Team onboarding"))

  return (
    <FormEditor
      document={document}
      onChange={setDocument}
      onPreviewSubmit={values => console.log(values)}
    />
  )
}
```

Add a field from the palette and select it on the canvas to edit its label, submission name, required status, and type-specific properties. The host owns the saved document and receives each valid edit via `onChange`. The panel keeps invalid edits available for correction while the preview continues to show the last valid document. Answers typed in the preview stay in the renderer.

Use **Add section** to group fields. Choose **Add fields to** in the palette to add directly to a section, or drag a field by its reorder handle. To reorder with the keyboard, focus the handle, press **Space** or **Enter** to pick up the field, and use **Up** or **Down** to choose a position. The arrow keys can cross section boundaries. Press **Space** or **Enter** to drop, or **Escape** to cancel. Focus returns to the moved field's handle after a drop.

Removing a section moves its fields to the end of **Unsectioned fields**. The canvas and renderer display unsectioned fields first, then named sections in document order. Existing flat documents remain valid under schema version 1.

Use the **Undo** and **Redo** buttons or press **Ctrl/⌘+Z** to undo and **Ctrl/⌘+Shift+Z** to redo while editing. **Ctrl+Y** also redoes on Windows and Linux. Typing into one property groups valid changes until focus leaves that control. Field moves, deletions, and other discrete changes each take one step. The preview keeps its own input shortcuts.

The editor keeps up to 100 undo steps in memory. Pass the document received by `onChange` back as the `document` prop, as in the example. Supplying a replacement document starts a fresh history.

The editor and renderer both use the built-in registry by default. To include custom fields, pass the same extended registry to the editor, document parser, and renderer. A custom definition can provide `initialConfig` to supply values required by its schema when a field is added from the palette. A schema that accepts `{}` can omit `initialConfig`.

### Make a field conditional

In **Field properties → Visibility**, choose another field under **Show based on**, then choose **Equals** or **Does not equal** and the answer to compare. For example, set **Company name** to appear when **Account type** equals **Business**. The editor saves the condition on the dependent field:

```json
{
  "showWhen": {
    "fieldId": "account",
    "operator": "equals",
    "value": "business"
  }
}
```

The property is named `showWhen` and references the source field's stable ID. Comparisons use exact values, so the number `1` and the text `"1"` are different. A hidden field is excluded from validation and submission and cannot reveal fields that depend on it. If it reappears during the same session, its draft answer is restored. Deleting a source field clears rules that reference it.

## Save and load JSON

```ts
import { exportFormDocument, importFormDocument } from "react-studio-kit"
import { builtInFields } from "react-studio-kit/renderer"
import type { FormDocument } from "react-studio-kit"

export function saveForm(document: FormDocument) {
  return exportFormDocument(document)
}

export function loadForm(json: string) {
  const result = importFormDocument(json, builtInFields)
  if (!result.success) {
    return { errors: result.issues.map(issue => (
      `${issue.path.join(".") || "document"} — ${issue.message}`
    )) }
  }
  return { document: result.document, migratedFrom: result.migratedFrom }
}
```

Export a validated document. Import JSON text with the same registry used to edit or render it. The [legacy onboarding example](tests/fixtures/legacy-onboarding-v0.json) uses schema version `0` with `key` and `props`. Import converts these to `name` and `config` in version `1`, preserves document and field IDs, and reports `migratedFrom: 0`. Current documents import without migration metadata. To validate an already decoded current document, use `parseFormDocument`.

## Render a saved form

Parse the decoded JSON with the registry you plan to render with. The standalone entry point includes text, email, number, select, checkbox, and date fields.

```tsx
import { parseFormDocument } from "react-studio-kit"
import { builtInFields, FormRenderer } from "react-studio-kit/renderer"
import type { SubmittedValues } from "react-studio-kit/renderer"

export function OnboardingForm({ savedDocument, onSubmit }: {
  savedDocument: unknown
  onSubmit: (values: SubmittedValues) => void
}) {
  const result = parseFormDocument(savedDocument, builtInFields)
  if (!result.success) {
    return <p role="alert">{result.issues.map(issue => issue.message).join(" ")}</p>
  }

  return <FormRenderer document={result.document} onSubmit={onSubmit} submitLabel="Continue" />
}
```

Set `required: true` on a saved field to require an answer. The renderer focuses the first invalid control on submit and links each error to its control. For a required checkbox, the user must check the box.

Each built-in field accepts an optional `config.defaultValue`. The callback receives values keyed by field name. Text and email produce strings, number produces a number or `null`, select produces an option string or `null`, checkbox produces a boolean, and date produces a `YYYY-MM-DD` string or `null`. Empty text and email produce `""`. The host app handles saving the submitted values.

## Register a custom field

Define a synchronous Zod 4 configuration schema and register a React component under a stable type key. TypeScript infers the component's `config` prop and the allowed editor controls from the schema.

```tsx
import { createFieldRegistry, defineField, parseFormDocument } from "react-studio-kit"
import { z } from "zod"

const registry = createFieldRegistry({
  rating: defineField({
    label: "Rating",
    configSchema: z.strictObject({
      max: z.number().int().min(1),
    }),
    component: ({ inputId, name, config, value, onChange, required, invalid, errorId }) => (
      <input
        id={inputId}
        name={name}
        required={required}
        aria-invalid={invalid || undefined}
        aria-describedby={errorId}
        type="range"
        min={1}
        max={config.max}
        value={typeof value === "number" ? value : 1}
        onChange={event => onChange(event.currentTarget.valueAsNumber)}
      />
    ),
    editableProperties: {
      max: { label: "Maximum", control: "number" },
    },
    initialConfig: { max: 10 },
    getDefaultValue: () => 1,
  }),
})

const savedDocument: unknown = {
  schemaVersion: 1,
  id: "onboarding",
  title: "Team onboarding",
  fields: [{
    id: "team-size",
    type: "rating",
    name: "teamSize",
    label: "How large is your team?",
    config: { max: 10 },
  }],
}

const result = parseFormDocument(savedDocument, registry)

if (result.success) {
  console.log(result.document.fields[0]?.config.max)
} else {
  for (const issue of result.issues) {
    console.error(issue.path.join(".") || "document", issue.message)
  }
}
```

Pass a decoded value from `JSON.parse` or `response.json()` to `parseFormDocument`. The SDK validates the document envelope and uses the selected registry entry's schema for each field's configuration. Each issue has a path and a message. Configuration schemas must accept and return JSON objects. If a schema normalizes configuration, its output must also be valid input when the form is opened again.

Use `createId()` when creating a document or field. It uses Web Crypto and requires a secure context in browsers. Keep IDs unique within the document and preserve them through edits. Each field has a unique `name`, which becomes its submission key. Documents store component type keys and configuration. React components and editor property metadata stay in the registry.

To render custom and built-in fields together, create a registry with `createFieldRegistry({ ...builtInFields, rating })`, where `rating` is your field definition. Use it for both `parseFormDocument` and the renderer's `registry` prop. A field definition can supply a pure `getDefaultValue(config)` function and a pure `validate(value, config)` function. Return a user-facing error string or `undefined` from `validate`. Pass the generated `inputId` and accessibility props to the custom control so the renderer can label it and focus it when validation fails.

## License

MIT
