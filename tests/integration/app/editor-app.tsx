import { useState } from "react"
import { FormEditor } from "react-studio-kit/editor"
import type { FormDocument } from "react-studio-kit"
import { onboarding, registry } from "./onboarding.js"

export function EditorApp() {
  const [document, setDocument] = useState<FormDocument>(onboarding)
  return <FormEditor document={document} registry={registry} onChange={setDocument} />
}
