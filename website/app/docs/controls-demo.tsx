"use client"

import { useId, useState } from "react"
import { Button, Checkbox, DateInput, Dropdown, Input, Textarea } from "form-studio-kit/controls"

const methods = [{ value: "email", label: "Email" }, { value: "phone", label: "Phone" }]

export function ControlsDemo() {
  const dateId = useId()
  const [method, setMethod] = useState("email")
  const [date, setDate] = useState("")
  const [values, setValues] = useState("")

  return (
    <div className="controls-demo">
      <form className="fsk-form" aria-label="Contact preferences" onSubmit={event => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        setValues(JSON.stringify(Object.fromEntries(data), null, 2))
      }}>
        <label>Name <Input name="name" placeholder="Avery Patel" /></label>
        <label>Contact method
          <Dropdown name="method" options={methods} value={method} onValueChange={setMethod} />
        </label>
        <div>
          <label htmlFor={dateId}>Preferred date</label>
          <DateInput id={dateId} name="date" value={date} onValueChange={setDate} />
        </div>
        <label>Notes <Textarea name="notes" rows={3} /></label>
        <label className="controls-demo__checkbox"><Checkbox name="updates" /> Send updates</label>
        <Button type="submit" variant="primary">Save preferences</Button>
      </form>
      <div className="controls-demo__result" aria-live="polite">
        <h3>Form values</h3>
        {values ? <pre className="submission-output"><code>{values}</code></pre> : <p>Submit the example to see its form data.</p>}
      </div>
    </div>
  )
}
