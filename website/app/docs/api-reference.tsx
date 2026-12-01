import Link from "next/link"
import { Braces, Component, LayoutTemplate, PanelTop } from "lucide-react"
import type { DocSection } from "./doc-page"

type Item = { name: string; signature?: string; description: string }
type Module = {
  id: string
  label: string
  path: string
  description: string
  icon: typeof Braces
  guide: string
  values: readonly Item[]
  types: readonly Item[]
  styles?: string
}

const modules: readonly Module[] = [
  {
    id: "api-root", label: "Core APIs", path: "form-studio-kit", icon: Braces, guide: "/docs/documents/",
    description: "Create a field registry and validate, migrate, or serialize a saved form.",
    values: [
      { name: "FORM_SCHEMA_VERSION", description: "The current saved document version. New documents currently use version 1." },
      { name: "createId", signature: "createId(): string", description: "Generates a unique ID for a document, field, or section. Save the ID with the document so it stays stable." },
      { name: "defineField", signature: "defineField(definition)", description: "Defines a React field with a Zod configuration schema, editable properties, and optional defaults and answer validation." },
      { name: "createFieldRegistry", signature: "createFieldRegistry(fields)", description: "Builds a typed registry. Each key is the field type stored in the document. Spread builtInFields to include the standard controls." },
      { name: "parseFormDocument", signature: "parseFormDocument(input, registry)", description: "Validates a decoded current-version document. On failure, returns issues with a path and a message." },
      { name: "importFormDocument", signature: "importFormDocument(json, registry)", description: "Decodes JSON, migrates a supported legacy document, and validates the result. A migration also reports migratedFrom." },
      { name: "exportFormDocument", signature: "exportFormDocument(document): string", description: "Serializes a valid document to JSON for saving or downloading." },
    ],
    types: [
      { name: "FormDocument", description: "The saved form with its version, ID, title, fields, and optional sections." },
      { name: "FormField", description: "A field definition with its stable ID, registry type, submission name, and configuration." },
      { name: "FormSection", description: "A section with an ID and title. Fields join it through sectionId." },
      { name: "VisibilityRule", description: "A show condition using equals, notEquals, includes, or notIncludes." },
      { name: "ComparisonRule", description: "A validateWith rule for matching answers or checking date and number ordering." },
      { name: "DocumentParseResult", description: "Discriminated result from parsing a decoded form." },
      { name: "DocumentImportResult", description: "Discriminated result from importing JSON, with optional migration metadata on success." },
      { name: "DocumentIssue", description: "A validation issue with a property path and a message." },
      { name: "FieldRegistry", description: "Read-only mapping of field types to registered definitions." },
      { name: "FieldDefinition", description: "A typed definition of the field component, config schema, and optional editing and validation behavior." },
      { name: "FieldComponentProps", description: "The custom component contract for config, value, onChange, input ID, and validation accessibility." },
      { name: "EditableProperties", description: "Maps configuration keys to editor controls and labels." },
      { name: "FieldValue", description: "A submitted answer can be a string, number, boolean, null, or an array of option strings." },
      { name: "JsonObject", description: "JSON-compatible object shape for field configuration." },
      { name: "JsonValue", description: "Recursive JSON scalar, array, or object type." },
    ],
  },
  {
    id: "api-editor", label: "Editor", path: "form-studio-kit/editor", icon: LayoutTemplate, guide: "/docs/editor/",
    description: "Embed the visual builder and save updated documents in your application.",
    styles: "form-studio-kit/editor/styles.css",
    values: [
      { name: "FormEditor", signature: "<FormEditor document={document} onChange={setDocument} />", description: "Renders the palette, canvas, properties, and live preview. Supply a custom registry or receive preview answers through onPreviewSubmit." },
      { name: "createFormDocument", signature: "createFormDocument(title?): FormDocument", description: "Creates an empty, current-version form with a stable ID." },
    ],
    types: [
      { name: "FormEditorProps", description: "The document, callbacks, registry, class hooks, and optional embedded preview." },
      { name: "FormEditorClassNames", description: "CSS class hooks for the workspace, panels, palette buttons, canvas rows, reorder handles, and drag preview." },
    ],
  },
  {
    id: "api-renderer", label: "Renderer", path: "form-studio-kit/renderer", icon: PanelTop, guide: "/docs/renderer/",
    description: "Render a validated form and receive its answers on submission.",
    styles: "form-studio-kit/renderer/styles.css",
    values: [
      { name: "FormRenderer", signature: "<FormRenderer document={document} onSubmit={handleSubmit} />", description: "Renders a parsed form, evaluates visibility rules, and validates visible answers. Accepts an optional registry and submitLabel." },
      { name: "builtInFields", description: "Registry containing text, email, number, select, checkbox, date, textarea, radio, and multi-select." },
    ],
    types: [
      { name: "FormRendererProps", description: "The document and submit handler, with optional initial values, draft callback, reset button, step layout, registry, and CSS class hooks." },
      { name: "FormSubmitContext", description: "The AbortSignal supplied to a submit handler that declares a second parameter." },
      { name: "FormSubmissionErrors", description: "An optional form error or a map of field errors keyed by submission name, returned directly or from a promise." },
      { name: "FormRendererClassNames", description: "CSS class hooks for titles, sections, field wrappers, labels, controls, popups, errors, and the submit button." },
      { name: "SubmittedValues", description: "The validated answers keyed by field submission name. Hidden fields are omitted." },
    ],
  },
  {
    id: "api-controls", label: "Controls", path: "form-studio-kit/controls", icon: Component, guide: "/docs/controls/",
    description: "Use the SDK's styled controls in custom fields or in the host app.",
    values: [
      { name: "Button", signature: '<Button variant="primary">Save</Button>', description: "Button variants include primary, secondary, danger, and ghost. Defaults to type button." },
      { name: "Input", signature: '<Input type="email" name="email" />', description: "Styled text, numeric, and other HTML inputs with standard input props and a forwarded ref." },
      { name: "Textarea", signature: '<Textarea name="notes" rows={4} />', description: "Styled multi-line input that accepts standard textarea props." },
      { name: "Checkbox", signature: '<Checkbox name="updates" />', description: "Styled checkbox with standard checked and onChange behavior." },
      { name: "Dropdown", signature: "<Dropdown value={value} options={options} onValueChange={setValue} />", description: "A single-select control with keyboard navigation and typeahead. Options have a string value and label." },
      { name: "DateInput", signature: "<DateInput value={date} onValueChange={setDate} />", description: "A date field with a calendar and direct input. Uses YYYY-MM-DD strings, with an empty string representing a cleared field." },
    ],
    types: [{ name: "DropdownProps", description: "The dropdown's value, options, change callback, and optional labeling and validation props." }],
  },
]

function ApiItems({ items, types = false }: { items: readonly Item[]; types?: boolean }) {
  return (
    <dl className="api-items">
      {items.map(item => (
        <div key={item.name} data-api-export={item.name} data-api-kind={types ? "type" : "value"}>
          <dt><code>{item.name}</code></dt>
          <dd>
            {item.signature && <code className="api-signature">{item.signature}</code>}
            <p>{item.description}</p>
          </dd>
        </div>
      ))}
    </dl>
  )
}

export const apiSections: DocSection[] = [
  {
    id: "entry-points", label: "Package entry points",
    content: (
      <div className="api-entry-grid">
        {modules.map(({ id, label, path, description, icon: Icon }) => (
          <a key={id} href={`#${id}`} className="docs-entry-card">
            <Icon size={20} aria-hidden="true" />
            <strong>{label}</strong>
            <code>{path}</code>
            <span>{description}</span>
          </a>
        ))}
      </div>
    ),
  },
  ...modules.map(module => ({
    id: module.id, label: module.label,
    content: (
      <div className="api-module" data-api-module={module.path}>
        <div className="api-module__intro">
          <p><code>{module.path}</code></p>
          <Link href={module.guide}>Open guide</Link>
        </div>
        <ApiItems items={module.values} />
        <h3>TypeScript types</h3>
        <ApiItems items={module.types} types />
        {module.styles && <p data-api-stylesheet={module.styles}>Stylesheet <code>{module.styles}</code></p>}
      </div>
    ),
  })),
]
