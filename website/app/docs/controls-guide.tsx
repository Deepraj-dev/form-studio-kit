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

export const controlsSections: DocSection[] = [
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
