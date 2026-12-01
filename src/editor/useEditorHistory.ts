import { useState } from "react"
import type { FormDocument } from "../document.js"
import { closeEditGroup, createHistory, reconcileHistory } from "./history.js"
import type { ControlledHistory, EditHistory } from "./history.js"

export function useEditorHistory(document: FormDocument, onChange: (document: FormDocument) => void) {
  const [state, setState] = useState<ControlledHistory>(() => ({ confirmed: createHistory(document), pending: undefined }))
  const current = reconcileHistory(state, document)
  if (current !== state) setState(current)

  return {
    history: current.confirmed,
    stage(next: EditHistory) {
      setState({ ...current, pending: next })
      onChange(next.present.document)
    },
    closeGroup() {
      setState(closeEditGroup)
    },
  }
}
