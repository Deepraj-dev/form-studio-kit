import type { FormDocument } from "../document.js"

const HISTORY_LIMIT = 100

interface EditorSnapshot {
  document: FormDocument
  selectedId: string | undefined
}

export interface EditHistory {
  past: EditorSnapshot[]
  present: EditorSnapshot
  future: EditorSnapshot[]
  group: string | undefined
  revision: number
}

export interface ControlledHistory {
  confirmed: EditHistory
  pending: EditHistory | undefined
}

export type HistoryDirection = "undo" | "redo"
export type EditorChange = (document: FormDocument, group?: string) => void

export function createHistory(document: FormDocument, revision = 0): EditHistory {
  return { past: [], present: { document, selectedId: undefined }, future: [], group: undefined, revision }
}

/** Record a change only after the host passes the emitted document back to the controlled editor. */
export function reconcileHistory(state: ControlledHistory, document: FormDocument): ControlledHistory {
  if (state.confirmed.present.document === document) return state
  if (state.pending?.present.document === document) return { confirmed: state.pending, pending: undefined }

  return { confirmed: createHistory(document, state.confirmed.revision + 1), pending: undefined }
}

export function recordEdit(
  history: EditHistory,
  next: EditorSnapshot,
  previousSelection: string | undefined,
  group?: string,
): EditHistory {
  if (next.document === history.present.document) return history

  const previous = { ...history.present, selectedId: previousSelection }
  const past = group !== undefined && group === history.group
    ? history.past
    : [...history.past, previous].slice(-HISTORY_LIMIT)
  return { ...history, past, present: next, future: [], group }
}

function closeGroup(history: EditHistory): EditHistory {
  return history.group === undefined ? history : { ...history, group: undefined }
}

export function closeEditGroup(state: ControlledHistory): ControlledHistory {
  const confirmed = closeGroup(state.confirmed)
  const pending = state.pending && closeGroup(state.pending)
  return confirmed === state.confirmed && pending === state.pending ? state : { confirmed, pending }
}

export function stepHistory(history: EditHistory, direction: HistoryDirection): EditHistory | undefined {
  const source = direction === "undo" ? history.past : history.future
  const present = source.at(-1)
  if (!present) return undefined

  const revision = history.revision + 1
  if (direction === "undo") {
    return { past: source.slice(0, -1), present, future: [...history.future, history.present], group: undefined, revision }
  }
  return { past: [...history.past, history.present], present, future: source.slice(0, -1), group: undefined, revision }
}

export function historyShortcut({ key, metaKey, ctrlKey, shiftKey, altKey, isComposing }: {
  key: string
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  isComposing: boolean
}): HistoryDirection | undefined {
  if ((!metaKey && !ctrlKey) || altKey || isComposing) return undefined
  const letter = key.toLowerCase()
  if (letter === "z") return shiftKey ? "redo" : "undo"
  if (letter === "y" && ctrlKey && !metaKey && !shiftKey) return "redo"
}
