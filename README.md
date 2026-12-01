<img src="website/public/form-studio-kit.svg" width="56" height="56" alt="" />

# Form Studio Kit

Form Studio Kit is a TypeScript SDK for embedding a visual form builder in React. The visual editor builds versioned form documents that you can save and pass to the standalone renderer.

## Install

Use matching versions of React and React DOM (18 or 19) and an ES module-aware bundler. The SDK works in JavaScript and includes declarations for TypeScript. Its UI targets browsers through React DOM.

```sh
npm install form-studio-kit
```

To try a local release tarball, run `npm install ./form-studio-kit-0.3.0.tgz` in your React app. Add `zod@^4` as a direct dependency when defining custom schemas.

In a Next.js App Router project, embed the editor or renderer from a `"use client"` component and define event handlers in the client component tree. Import the stylesheet for the entry point you use.

| Entry point | Use |
| --- | --- |
| `form-studio-kit` | Form types, registries, validation, and versioned JSON import and export |
| `form-studio-kit/renderer` | Render saved forms and receive submitted values |
| `form-studio-kit/editor` | Embed the visual editor and live preview |
| `form-studio-kit/editor/styles.css` | Editor and shared control styles |
| `form-studio-kit/renderer/styles.css` | Standalone renderer and shared control styles |
| `form-studio-kit/controls` | Reusable Button, Input, Textarea, Checkbox, Dropdown, and DateInput |

## What's new in 0.3.0

- Prefill answers with `initialValues`, capture drafts with `onValuesChange`, and show an optional reset button with `resetLabel`. Drafts retain hidden answers so people can resume their form. Submissions include visible answers only.
- Return a promise from `onSubmit` to show a pending state and prevent duplicate submissions. Return `{ fieldErrors: { email: "This address is already registered" } }` or a `formError` to show an actionable error. A handler declared as `(values, context)` also receives an abort signal.
- Set `layout="steps"` to turn visible sections into steps. The renderer validates the current step before advancing and validates all visible answers on the final submit.
- Add textarea, radio groups, and multi-select directly from the palette. Multi-select answers are arrays of option strings. Visibility rules can check whether an option is included.
- Set a `validateWith` comparison in Field properties. Match two answers or require one date or number to follow another. Rules skip hidden sources and run once both values are valid.

Saved v0 and v1 forms still import. New forms use schema version 1. Earlier package versions cannot interpret the new field types or rule options.

[Try the Application workflow](https://deepraj-dev.github.io/form-studio-kit/playground/) · [Renderer guide](https://deepraj-dev.github.io/form-studio-kit/docs/renderer/)

## What's new in 0.2.0

- **Custom CSS classes** for the editor and renderer, including field controls, popup menus, and drag previews. Both components support CSS modules, utility classes, and regular CSS.
- **Drag and drop** keeps the preview at the grab point, maintains an insertion target between sections, and animates the affected rows after a drop. Keyboard reordering still works and the drop animation respects reduced-motion preferences.
- **Playground** now separates the editor from the standalone preview. Select **Test form**, switch between **Wide** and **Phone**, or toggle **Custom CSS** without resetting answers. **Submitted values** shows the payload your app receives, and **Form JSON** supports validation, import, and download.

[Open the playground](https://deepraj-dev.github.io/form-studio-kit/playground/) · [Read the styling guide](https://deepraj-dev.github.io/form-studio-kit/docs/controls/#style-sdk)

### Style the SDK with your own classes

Pass `className` to either component root and `classNames` for individual elements. Your classes are appended to the default classes, so you can use CSS modules, utility classes, or global CSS.

```tsx
<FormEditor
  document={document}
  onChange={setDocument}
  className="builder"
  classNames={{ palette: "builder-tools", canvas: "builder-canvas", dragHandle: "builder-grip" }}
  previewClassNames={{ submit: "booking-submit" }}
/>

<FormRenderer
  document={document}
  onSubmit={handleSubmit}
  className="booking-form"
  classNames={{ field: "booking-field", control: "booking-input", popup: "booking-menu", submit: "booking-submit" }}
/>
```

| Component | Available class slots |
| --- | --- |
| `FormEditorClassNames` | `history`, `workspace`, `palette`, `paletteButton`, `canvas`, `group`, `field`, `fieldButton`, `dragHandle`, `dragPreview`, `properties`, `preview` |
| `FormRendererClassNames` | `title`, `section`, `sectionTitle`, `field`, `label`, `control`, `popup`, `error`, `validationSummary`, `submit` |

Use the renderer's `popup` slot for menus and calendars. They render outside the form element. Custom fields can forward the `className` and `popupClassName` props. For standalone controls, use `menuClassName` on `Dropdown` and `calendarClassName` on `DateInput`. Renderer field wrappers expose `data-field-id` and `data-field-type` for targeting individual fields.

The editor shows an embedded preview by default. Use `previewClassName` to style its form root and `previewClassNames` to style its elements. Set `showPreview={false}` to place the standalone renderer elsewhere.

## Embed the form editor

```tsx
import { useState } from "react"
import { createFormDocument, FormEditor } from "form-studio-kit/editor"
import "form-studio-kit/editor/styles.css"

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
import { exportFormDocument, importFormDocument } from "form-studio-kit"
import { builtInFields } from "form-studio-kit/renderer"
import type { FormDocument } from "form-studio-kit"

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

Parse the decoded JSON with the registry you plan to render with. The standalone entry point includes text, email, number, select, checkbox, date, textarea, radio, and multi-select fields.

```tsx
import { parseFormDocument } from "form-studio-kit"
import { builtInFields, FormRenderer } from "form-studio-kit/renderer"
import "form-studio-kit/renderer/styles.css"
import type { SubmittedValues } from "form-studio-kit/renderer"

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

The renderer stylesheet includes the custom dropdown and calendar. The editor stylesheet already includes these styles. Set CSS properties such as `--fsk-accent`, `--fsk-line`, `--fsk-surface`, and `--fsk-radius` on your app's document root to theme both inline controls and floating panels.

Each built-in field accepts an optional `config.defaultValue`. The callback receives values keyed by field name. Text, email, and textarea produce strings, including `""` for empty answers. Number produces a number or `null`. Select and radio produce an option string or `null`. Checkbox produces a boolean, date produces a `YYYY-MM-DD` string or `null`, and multi-select produces an array of option strings, including `[]` for an empty answer. The host app handles saving the submitted values.

## Register a custom field

Define a synchronous Zod 4 configuration schema and register a React component under a stable type key. TypeScript infers the component's `config` prop and the allowed editor controls from the schema.

```tsx
import { createFieldRegistry, defineField, parseFormDocument } from "form-studio-kit"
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

Use `createId()` when creating a document or field. It uses Web Crypto to generate a UUID, including in browser contexts that expose `crypto.getRandomValues()` without `crypto.randomUUID()`. Keep IDs unique within the document and preserve them through edits. Each field has a unique `name`, which becomes its submission key. Documents store component type keys and configuration. React components and editor property metadata stay in the registry.

To render custom and built-in fields together, create a registry with `createFieldRegistry({ ...builtInFields, rating })`, where `rating` is your field definition. Use it for both `parseFormDocument` and the renderer's `registry` prop. A field definition can supply a pure `getDefaultValue(config)` function and a pure `validate(value, config)` function. Return a user-facing error string or `undefined` from `validate`. Pass the generated `inputId` and accessibility props to the custom control so the renderer can label it and focus it when validation fails.

## Develop locally

Use Node.js 24 and npm.

```sh
npm ci
npm test
npm run build
```

### Integration and performance checks

```sh
npm ci
npm test
npm run test:integration
npm run benchmark
npx playwright-core install chromium
npm run test:integration -- --browser
```

The integration check packs the current SDK, installs it in a separate React app with its own lockfile, type-checks and renders both entry points, and inspects the production bundle's dependency graph. The optional browser check exercises pointer and keyboard moves within and across sections, focus restoration, undo and redo, and custom-field validation and submission. GitHub Actions is configured to run the browser check.

Production consumer bundles measured with esbuild 0.27.3 and React 19.2.5. The JS totals include React, Zod, and the consumer's custom field. Gzip sizes use level 9. The integration fixture builds a single JavaScript file per app. Bundlers with code splitting can load the calendar when it is opened.

| Consumer entry | JS bytes | Gzipped JS bytes | CSS bytes | Gzipped CSS bytes |
| --- | ---: | ---: | ---: | ---: |
| Renderer only | 682,723 | 177,375 | 6,762 | 1,905 |
| Editor and preview | 708,425 | 185,130 | 12,265 | 3,005 |

Editing benchmarks ran on an Apple M4 with Node 24.21.0. Each case used 40 warmup iterations and 200 measured iterations. The forms use five sections and conditional fields. These timings cover the SDK's document operations. Browser rendering and paint are outside the measurement.

| Fields | Property edit p50 / p95 | Cross-section move p50 / p95 |
| ---: | ---: | ---: |
| 100 | 0.087 / 0.134 ms | 0.005 / 0.008 ms |
| 500 | 0.378 / 0.449 ms | 0.018 / 0.021 ms |
| 1,000 | 0.760 / 0.926 ms | 0.032 / 0.041 ms |

### Check a release tarball

```sh
npm pack
npm run test:integration -- --tarball ./form-studio-kit-0.3.0.tgz
```

The check installs the exact archive into a clean React app. It verifies the public exports, editor stylesheet, and TypeScript declarations with NodeNext and Bundler resolution, then renders both entry points.

### Run the docs and playground

```sh
npm run site:dev
npm run site:build
npm run site:check
```

Open `http://localhost:3000/` for local development. The production build exports to `website/out` with directory indexes and assets. In GitHub Actions, the base path follows the repository name. Local production builds use `/form-studio-kit/`. The playground uses the same editor, renderer, and JSON APIs as an SDK consumer.

After installing Playwright Chromium, run `npm run site:check -- --browser` to exercise navigation, form submission, JSON round-tripping, and the legacy migration in the static export.

### Deploy the website to GitHub Pages

In the repository's **Settings → Pages**, set **Build and deployment → Source** to **GitHub Actions**. This is a one-time repository setting. Push the workflow to `main` after setting the source. The workflow rebuilds and checks the static export before each deployment. To retry a deployment without a new commit, open **Actions → Deploy website to GitHub Pages**, select `main`, and click **Run workflow**.

The GitHub Pages environment links to the deployed site. For this repository, the URL is `https://deepraj-dev.github.io/form-studio-kit/`.

## License

[MIT](LICENSE)
