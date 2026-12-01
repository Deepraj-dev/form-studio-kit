import { useState } from "react"
import { FormEditor } from "form-studio-kit/editor"
import type { FormDocument } from "form-studio-kit"
import { onboarding, registry } from "./onboarding.js"

export function EditorApp() {
  const [document, setDocument] = useState<FormDocument>(onboarding)
  return <FormEditor document={document} registry={registry} onChange={setDocument} />
}
