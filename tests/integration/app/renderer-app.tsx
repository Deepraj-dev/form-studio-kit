import { useState } from "react"
import { FormRenderer } from "form-studio-kit/renderer"
import type { SubmittedValues } from "form-studio-kit/renderer"
import { onboarding, registry } from "./onboarding.js"

export function RendererApp() {
  const [submission, setSubmission] = useState<SubmittedValues>()

  return (
    <>
      <FormRenderer document={onboarding} registry={registry} onSubmit={setSubmission} />
      <output aria-label="Submitted values">{submission && JSON.stringify(submission)}</output>
    </>
  )
}
