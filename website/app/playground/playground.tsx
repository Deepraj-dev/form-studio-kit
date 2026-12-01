"use client"

import * as Tabs from "@radix-ui/react-tabs"
import { Braces, Download, Eye, FileJson, LayoutGrid, Plus, Send, Upload } from "lucide-react"
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react"
import { useId, useRef, useState } from "react"
import { exportFormDocument, importFormDocument, parseFormDocument } from "form-studio-kit"
import type { DocumentIssue, FormDocument } from "form-studio-kit"
import { createFormDocument, FormEditor } from "form-studio-kit/editor"
import { builtInFields } from "form-studio-kit/renderer"
import type { SubmittedValues } from "form-studio-kit/renderer"
import "form-studio-kit/editor/styles.css"
import onboardingExample from "../../../tests/fixtures/conditional-onboarding.json"
import legacyExample from "../../../tests/fixtures/legacy-onboarding-v0.json"

const onboarding = parseFormDocument(onboardingExample, builtInFields)
if (!onboarding.success) throw new Error(JSON.stringify(onboarding.issues))
const initialDocument = onboarding.document

type Feedback = { message: string; issues?: DocumentIssue[] }
type Panel = "editor" | "json" | "submission"

export function Playground() {
  const [document, setDocument] = useState<FormDocument>(initialDocument)
  const [editorKey, setEditorKey] = useState(0)
  const [json, setJson] = useState("")
  const [feedback, setFeedback] = useState<Feedback>()
  const [submission, setSubmission] = useState<SubmittedValues>()
  const [panel, setPanel] = useState<Panel>("editor")
  const tabs = useRef<Record<Panel, HTMLButtonElement | null>>({ editor: null, json: null, submission: null })
  const fileRequest = useRef(0)
  const fileInput = useRef<HTMLInputElement>(null)
  const editorPanel = useRef<HTMLDivElement>(null)
  const jsonId = useId()
  const reducedMotion = useReducedMotion()

  function showPanel(next: Panel) {
    setPanel(next)
    tabs.current[next]?.focus()
  }

  function cancelRead() {
    fileRequest.current++
  }

  function replace(next: FormDocument, message: string) {
    cancelRead()
    setDocument(next)
    setEditorKey(key => key + 1)
    setSubmission(undefined)
    setFeedback({ message })
  }

  function loadJson(text: string) {
    cancelRead()
    const result = importFormDocument(text, builtInFields)
    if (!result.success) {
      setFeedback({ message: "Could not import this form.", issues: result.issues })
      return
    }

    const version = result.migratedFrom
    replace(result.document, version === undefined ? "Form imported." : `Migrated schema ${version} → ${result.document.schemaVersion}.`)
    setJson(exportFormDocument(result.document))
    showPanel(version === undefined ? "editor" : "json")
  }

  function exportJson() {
    cancelRead()
    setJson(exportFormDocument(document))
    setFeedback({ message: "Exported the current form to the JSON editor." })
  }

  function downloadJson() {
    const url = URL.createObjectURL(new Blob([exportFormDocument(document)], { type: "application/json" }))
    const link = window.document.createElement("a")
    link.href = url
    link.download = `${document.id}.json`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function readFile(file: File) {
    const request = ++fileRequest.current
    try {
      const text = await file.text()
      if (request !== fileRequest.current) return
      setJson(text)
      setFeedback({ message: "File loaded. Select Import JSON to open the form." })
    } catch {
      if (request !== fileRequest.current) return
      setFeedback({ message: "Could not read this file.", issues: [] })
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <Tabs.Root className="studio-workspace" value={panel} activationMode="manual" onValueChange={value => setPanel(value as Panel)}>
        <div className="studio-toolbar">
          <div className="studio-toolbar__document">
            <span className="studio-toolbar__icon"><FileJson size={19} aria-hidden="true" /></span>
            <div><strong>{document.title}</strong><small>{document.fields.length} {document.fields.length === 1 ? "field" : "fields"} · Schema v{document.schemaVersion}</small></div>
          </div>
          <div className="studio-toolbar__actions">
            <select aria-label="Load example" value="" onChange={event => {
              if (event.currentTarget.value === "legacy") loadJson(JSON.stringify(legacyExample))
              if (event.currentTarget.value === "onboarding") {
                setJson("")
                replace(initialDocument, "Onboarding example loaded.")
                showPanel("editor")
              }
            }}>
              <option value="" disabled>Load example</option>
              <option value="onboarding">Team onboarding</option>
              <option value="legacy">Legacy onboarding (v0)</option>
            </select>
            <button type="button" className="button button--secondary" onClick={() => {
              setJson("")
              replace(createFormDocument(), "Blank form created.")
              showPanel("editor")
            }}><Plus size={17} aria-hidden="true" /> Blank form</button>
          </div>
        </div>
        <div className="studio-workspace__header">
          <Tabs.List className="tab-strip" aria-label="Playground workspace">
            {([
              { id: "editor", label: "Editor", icon: LayoutGrid },
              { id: "json", label: "Form JSON", icon: Braces },
              { id: "submission", label: "Submitted values", icon: Send },
            ] as const).map(({ id, label, icon: Icon }) => (
              <Tabs.Trigger key={id} ref={button => { tabs.current[id] = button }} value={id} className="tab-trigger">
                {panel === id && <motion.span layoutId="workspace-tab" className="workspace-tab__active"
                  transition={{ type: "spring", stiffness: 500, damping: 42 }} aria-hidden="true" />}
                <span><Icon size={17} aria-hidden="true" /> {label}</span>
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          {panel === "editor" && <button className="studio-preview-jump" type="button" onClick={() => {
            const preview = editorPanel.current?.querySelector<HTMLElement>(".fsk-editor__preview")
            preview?.setAttribute("tabindex", "-1")
            preview?.focus({ preventScroll: true })
            preview?.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth", block: "nearest" })
          }}><Eye size={17} aria-hidden="true" /> Jump to preview</button>}
        </div>

        <div role={feedback?.issues ? "alert" : "status"} aria-atomic="true" className="transfer-status">
          <AnimatePresence initial={false}>
            {feedback && (
              <motion.div key={feedback.message} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: .18 }} className={feedback.issues ? "transfer-status--error" : undefined}>
                <p>{feedback.message}</p>
                {Boolean(feedback.issues?.length) && (
                  <ul>{feedback.issues?.map((issue, index) => (
                    <li key={index}><code>{issue.path.join(".") || "document"}</code> {issue.message}</li>
                  ))}</ul>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <Tabs.Content value="editor" className="tab-panel playground-editor" ref={editorPanel} forceMount>
          {document.id === initialDocument.id && (
            <p className="playground-hint">Choose <strong>Business</strong> in the live preview to reveal the company field.</p>
          )}
          <FormEditor key={editorKey} document={document} registry={builtInFields}
            onChange={next => { setDocument(next); setSubmission(undefined) }}
            onPreviewSubmit={values => { setSubmission(values); showPanel("submission") }} />
        </Tabs.Content>

        <Tabs.Content value="json" className="tab-panel workspace-panel" forceMount>
          <h2>Form JSON</h2>
          <p>Copy or download the current definition, or paste a saved document to rebuild the form.</p>
          <label className="sr-only" htmlFor={jsonId}>Form document JSON</label>
          <textarea id={jsonId} spellCheck={false} value={json}
            placeholder="Export the current form or paste a saved document here."
            onChange={event => { cancelRead(); setJson(event.currentTarget.value); setFeedback(undefined) }} />
          <div className="button-row form-actions">
            <button type="button" className="button button--primary" onClick={exportJson}>Export JSON</button>
            <button type="button" className="button button--secondary" onClick={() => loadJson(json)}>Import JSON</button>
            <button type="button" className="button button--secondary" onClick={downloadJson}><Download size={16} aria-hidden="true" /> Download</button>
            <button type="button" className="button button--secondary" onClick={() => fileInput.current?.click()}>
              <Upload size={16} aria-hidden="true" /> Choose file
            </button>
            <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={event => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ""
              if (file) void readFile(file)
            }} />
          </div>
        </Tabs.Content>

        <Tabs.Content value="submission" className="tab-panel workspace-panel" forceMount>
          <h2>Submitted values</h2>
          <p>These answers are the payload your app receives after validation.</p>
          <div role="status" aria-atomic="true">
            {submission
              ? <pre className="submission-output"><code>{JSON.stringify(submission, null, 2)}</code></pre>
              : <p>Submit the live preview to see the values your app receives.</p>}
          </div>
        </Tabs.Content>
      </Tabs.Root>
    </MotionConfig>
  )
}
