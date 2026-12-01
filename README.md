# React Studio Kit

React Studio Kit is a TypeScript SDK for embedding a visual form builder in React. Its first development stage provides the shared form document and field registry that the editor and renderer will use.

## Develop locally

Use Node.js 24 and npm.

```sh
npm ci
npm test
npm run build
```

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
    component: ({ inputId, name, config, value, onChange }) => (
      <input
        id={inputId}
        name={name}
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

## License

MIT
