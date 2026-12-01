"use client"

import { useRef, useState } from "react"
import type { FormRendererProps, SubmittedValues } from "form-studio-kit/renderer"
import { FormRenderer } from "form-studio-kit/renderer"
import { Button } from "form-studio-kit/controls"

const draftKey = "form-studio-kit:playground:application"
const exampleValues = { organization: "Example Studio", startsOn: "2027-01-15", endsOn: "2027-01-16" }

export function ApplicationPreview({ onSubmit, ...props }: FormRendererProps) {
  const [initialValues, setInitialValues] = useState<Readonly<SubmittedValues>>(exampleValues)
  const [draftVersion, setDraftVersion] = useState(0)
  const [message, setMessage] = useState("")
  const draft = useRef<SubmittedValues>({ ...exampleValues })

  function saveDraft() {
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(draft.current))
      setMessage("Draft saved in this browser tab.")
    } catch {
      setMessage("Browser storage is unavailable. Your current answers are still in the form.")
    }
  }

  function restoreDraft() {
    try {
      const json = sessionStorage.getItem(draftKey)
      if (!json) {
        setMessage("There’s no saved draft in this tab.")
        return
      }
      const saved: unknown = JSON.parse(json)
      if (!saved || typeof saved !== "object" || Array.isArray(saved)) throw new Error("Invalid draft")
      draft.current = saved as SubmittedValues
      setInitialValues(draft.current)
      setDraftVersion(version => version + 1)
      setMessage("Draft restored. You can continue editing your answers.")
    } catch {
      setMessage("Couldn’t restore the draft. Your current answers are still in the form.")
    }
  }

  return (
    <div className="playground-application">
      <div className="button-row">
        <Button onClick={saveDraft}>Save draft</Button>
        <Button onClick={restoreDraft}>Restore draft</Button>
      </div>
      {message && <p role="status">{message}</p>}
      <p>Keep “Example Studio” to see a server field error, then enter a different organization and try again.</p>
      <FormRenderer {...props} key={draftVersion} initialValues={initialValues} layout="steps" resetLabel="Reset answers"
        onValuesChange={values => { draft.current = values }}
        onSubmit={async (values, context) => {
          await new Promise<void>(resolve => {
            const timer = window.setTimeout(resolve, 700)
            context.signal.addEventListener("abort", () => { window.clearTimeout(timer); resolve() }, { once: true })
          })
          if (context.signal.aborted) return
          if (typeof values.organization === "string" && values.organization.trim().toLowerCase() === "example studio") {
            return { fieldErrors: { organization: "This organization is already registered. Enter a different name." } }
          }
          return onSubmit(values, context)
        }} />
    </div>
  )
}
