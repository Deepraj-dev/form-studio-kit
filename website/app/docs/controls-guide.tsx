import type { FormEditorClassNames } from "form-studio-kit/editor"
import type { FormRendererClassNames } from "form-studio-kit/renderer"
import { SyntaxCode } from "../../components/syntax-code"
import type { DocSection } from "./doc-page"
import { ControlsDemo } from "./controls-demo"

const code = `import { useState } from "react"
import { Button, Checkbox, DateInput, Dropdown, Input, Textarea } from "form-studio-kit/controls"
import "form-studio-kit/renderer/styles.css"

const options = [
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
]

export function ContactPreferences() {
  const [method, setMethod] = useState("email")
  const [date, setDate] = useState("")

  return (
    <form onSubmit={event => {
      event.preventDefault()
      console.log(Object.fromEntries(new FormData(event.currentTarget)))
    }}>
      <label>Name <Input name="name" autoComplete="name" /></label>
      <label>Notes <Textarea name="notes" rows={3} /></label>
      <label>Contact method
        <Dropdown name="method" value={method} options={options} onValueChange={setMethod} />
      </label>
      <label htmlFor="contact-date">Preferred date</label>
      <DateInput id="contact-date" name="date" value={date} onValueChange={setDate} />
      <label><Checkbox name="updates" /> Send updates</label>
      <Button type="submit" variant="primary">Save preferences</Button>
    </form>
  )
}`

const stylingCode = `import { FormEditor } from "form-studio-kit/editor"
import { FormRenderer } from "form-studio-kit/renderer"
import "form-studio-kit/editor/styles.css"
import styles from "./booking.module.css"

<FormEditor
  document={document}
  onChange={setDocument}
  className={styles.builder}
  classNames={{ canvas: styles.canvas, dragHandle: styles.grip }}
  showPreview={false}
/>

<FormRenderer
  document={document}
  onSubmit={handleSubmit}
  className={styles.form}
  classNames={{
    field: styles.field,
    control: styles.input,
    popup: styles.menu,
    submit: styles.submit,
  }}
/>`

const editorSlots = {
  history: "Undo and redo toolbar",
  workspace: "Layout containing the palette, canvas, and properties",
  palette: "Field palette panel",
  paletteButton: "Each add-field button",
  canvas: "Canvas panel",
  group: "Each canvas section",
  field: "Each canvas field row",
  fieldButton: "The button that selects a field",
  dragHandle: "Reorder handle",
  dragPreview: "Floating row shown while dragging",
  properties: "Field properties panel",
  preview: "Embedded preview panel",
} satisfies Record<keyof FormEditorClassNames, string>

const rendererSlots = {
  title: "Form heading",
  section: "Fieldset for a named section",
  sectionTitle: "Section legend",
  field: "Individual field wrapper",
  label: "Field label",
  control: "Focusable input or dropdown trigger",
  popup: "Dropdown menu or date calendar",
  error: "Inline field error",
  validationSummary: "Validation summary above the form",
  submit: "Submit button",
} satisfies Record<keyof FormRendererClassNames, string>

function ClassSlots({ slots }: { slots: Record<string, string> }) {
  return (
    <dl className="api-items">
      {Object.entries(slots).map(([slot, description]) => (
        <div key={slot}><dt><code>{slot}</code></dt><dd>{description}</dd></div>
      ))}
    </dl>
  )
}

export const controlsSections: DocSection[] = [
  {
    id: "style-sdk", label: "Style the editor and renderer",
    content: <>
      <p>Use <code>className</code> on either component root and <code>classNames</code> for individual elements. The SDK appends your classes to its defaults. CSS modules and regular CSS both work.</p>
      <SyntaxCode code={stylingCode} label="BookingForm.tsx" />
      <p>Use the renderer’s <code>popup</code> slot for dropdown menus and calendars, which are rendered outside the form. Registered field components can forward <code>className</code> to their control and <code>popupClassName</code> to their popup.</p>
      <p><code>showPreview</code> defaults to true. For the embedded form, use <code>previewClassName</code> on its root and <code>previewClassNames</code> on its elements. Set <code>showPreview</code> to false to render it separately. A renderer-only app can import <code>form-studio-kit/renderer/styles.css</code>.</p>
      <p>Renderer field wrappers expose <code>data-field-id</code> and <code>data-field-type</code>. Named sections expose <code>data-section-id</code>. Apply styles to the popup class directly because menus and calendars render outside the form.</p>
    </>,
  },
  {
    id: "class-slots", label: "CSS class slots",
    content: <>
      <h3>Editor</h3>
      <ClassSlots slots={editorSlots} />
      <h3>Renderer</h3>
      <ClassSlots slots={rendererSlots} />
      <p>When using the controls directly, pass <code>className</code> to style the input or trigger. Use <code>menuClassName</code> on <code>Dropdown</code> and <code>calendarClassName</code> on <code>DateInput</code> to style their popups.</p>
    </>,
  },
  {
    id: "try-controls", label: "Try the controls",
    content: <><p>Change the controls and submit to inspect their form values.</p><ControlsDemo /></>,
  },
  {
    id: "import-controls", label: "Use the controls in React",
    content: <><p>Import the renderer stylesheet for the shared styles. The editor stylesheet already includes them.</p>
      <SyntaxCode code={code} label="ContactPreferences.tsx" /></>,
  },
]
