"use client"

import * as Tabs from "@radix-ui/react-tabs"
import { Braces, Download, Eye, FileJson, LayoutGrid, Monitor, Palette, Plus, Send, Smartphone, Upload } from "lucide-react"
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react"
import { useId, useRef, useState } from "react"
import Link from "next/link"
import { CodeBlock } from "../../components/code-block"
import { exportFormDocument, importFormDocument } from "form-studio-kit"
import type { DocumentIssue, FormDocument } from "form-studio-kit"
import { createFormDocument, FormEditor } from "form-studio-kit/editor"
import { FormRenderer } from "form-studio-kit/renderer"
import type { SubmittedValues } from "form-studio-kit/renderer"
import { Button, Dropdown, Textarea } from "form-studio-kit/controls"
import { ApplicationPreview } from "./application-preview"
import { examples, initialDocument, legacyJson, playgroundRegistry } from "./examples"

type Feedback = { message: string; issues?: DocumentIssue[] }
type Panel = "editor" | "preview" | "json" | "submission"

const editorClasses = {
  workspace: "playground-builder",
  palette: "playground-palette",
  paletteButton: "playground-field-type",
  canvas: "playground-canvas",
  properties: "playground-inspector",
}
const rendererClasses = { field: "playground-answer", control: "playground-control", submit: "playground-submit" }

export function Playground() {
  const [document, setDocument] = useState<FormDocument>(initialDocument)
  const [editorKey, setEditorKey] = useState(0)
  const [json, setJson] = useState("")
  const [feedback, setFeedback] = useState<Feedback>()
  const [submission, setSubmission] = useState<SubmittedValues>()
  const [panel, setPanel] = useState<Panel>("editor")
  const [previewWidth, setPreviewWidth] = useState<"wide" | "phone">("wide")
  const [appearance, setAppearance] = useState<"studio" | "custom">("studio")
  const tabs = useRef<Record<Panel, HTMLButtonElement | null>>({ editor: null, preview: null, json: null, submission: null })
  const fileRequest = useRef(0)
  const fileInput = useRef<HTMLInputElement>(null)
  const editorPanel = useRef<HTMLDivElement>(null)
  const jsonId = useId()
  const reducedMotion = useReducedMotion()
  const currentExample = examples.find(example => example.document.id === document.id)
  const PreviewRenderer = currentExample?.value === "application" ? ApplicationPreview : FormRenderer
  const exported = panel === "json" ? exportFormDocument(document) : ""

  function submit(values: SubmittedValues) {
    setSubmission(values)
    showPanel("submission")
  }

  function selectExample(value: string) {
    if (value === "legacy") {
      loadJson(legacyJson)
      return
    }
    const example = examples.find(option => option.value === value)
    if (!example) return
    setJson("")
    replace(example.document, `${example.label} loaded.`)
    showPanel("editor")
  }

  function showPanel(next: Panel) {
    setPanel(next)
    tabs.current[next]?.focus()
  }

  function jumpToEditorPanel(section: "palette-panel" | "canvas-panel" | "properties-panel") {
    const target = editorPanel.current?.querySelector<HTMLElement>(`.fsk-editor__${section}`)
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth", block: "start" })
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

  function loadJson(text: string, validateOnly = false) {
    cancelRead()
    const result = importFormDocument(text, playgroundRegistry)
    if (!result.success) {
      setFeedback({ message: validateOnly ? "This form JSON is invalid." : "Could not import this form.", issues: result.issues })
      return
    }

    const version = result.migratedFrom
    if (validateOnly) {
      setFeedback({ message: version === undefined
        ? `Valid schema v${result.document.schemaVersion}.`
        : `Valid legacy JSON. Import will migrate schema ${version} → ${result.document.schemaVersion}.` })
      return
    }

    replace(result.document, version === undefined ? "Form imported." : `Migrated schema ${version} → ${result.document.schemaVersion}.`)
    setJson(version === undefined ? exportFormDocument(result.document) : text)
    showPanel(version === undefined ? "editor" : "json")
  }

  function exportJson() {
    cancelRead()
    setJson(exported)
    setFeedback({ message: "Copied the current schema to the import editor." })
  }

  function downloadJson() {
    const url = URL.createObjectURL(new Blob([exported], { type: "application/json" }))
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
            <Dropdown aria-label="Load example" value="" placeholder="Load example"
              options={[...examples, { value: "legacy", label: "Legacy onboarding (v0)" }]} onValueChange={selectExample} />
            <Button onClick={() => {
              setJson("")
              replace(createFormDocument(), "Blank form created.")
              showPanel("editor")
            }}><Plus size={17} aria-hidden="true" /> Blank form</Button>
          </div>
        </div>
        <div className="studio-workspace__header">
          <Tabs.List className="tab-strip" aria-label="Playground workspace">
            {([
              { id: "editor", label: "Editor", icon: LayoutGrid },
              { id: "preview", label: "Standalone preview", icon: Eye },
              { id: "json", label: "Form JSON", icon: Braces },
              { id: "submission", label: "Submitted values", icon: Send },
            ] as const).map(({ id, label, icon: Icon }) => (
              <Tabs.Trigger key={id} ref={button => { tabs.current[id] = button }} value={id} className="tab-trigger">
                <span><Icon size={17} aria-hidden="true" /> {label}</span>
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          {panel === "editor" && <Button variant="primary" className="playground-open-preview" onClick={() => showPanel("preview")}>
            <Eye size={17} aria-hidden="true" /> Test form
          </Button>}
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
          <nav className="studio-editor-nav" aria-label="Editor sections">
            <Button variant="ghost" className="studio-preview-jump" onClick={() => jumpToEditorPanel("palette-panel")}>Palette</Button>
            <Button variant="ghost" className="studio-preview-jump" onClick={() => jumpToEditorPanel("canvas-panel")}>Canvas</Button>
            <Button variant="ghost" className="studio-preview-jump" onClick={() => jumpToEditorPanel("properties-panel")}>Properties</Button>

          </nav>
          <div className="playground-context">
            <p>{currentExample?.hint ?? "Add a field from the palette, then select it on the canvas to edit its properties."}</p>
            <Link href="/docs/editor/">Editor guide</Link>
          </div>
          <FormEditor key={editorKey} className="playground-form-editor" classNames={editorClasses} showPreview={false}
            document={document} registry={playgroundRegistry}
            onChange={next => { setDocument(next); setSubmission(undefined) }} />
        </Tabs.Content>

        <Tabs.Content value="preview" className="tab-panel workspace-panel" forceMount>
          <div className="workspace-panel-heading">
            <div><h2>Standalone preview</h2><p>Fill out the current form using the standalone renderer.</p></div>
            <Link href="/docs/renderer/">Renderer guide</Link>
          </div>
          <div className="playground-preview-toolbar">
            <div role="group" aria-label="Preview width" className="playground-segmented">
              <Button variant="ghost" aria-pressed={previewWidth === "wide"} onClick={() => setPreviewWidth("wide")}>
                <Monitor size={16} aria-hidden="true" /> Wide
              </Button>
              <Button variant="ghost" aria-pressed={previewWidth === "phone"} onClick={() => setPreviewWidth("phone")}>
                <Smartphone size={16} aria-hidden="true" /> Phone
              </Button>
            </div>
            <div role="group" aria-label="Form appearance" className="playground-segmented">
              <Button variant="ghost" aria-pressed={appearance === "studio"} onClick={() => setAppearance("studio")}>Default styles</Button>
              <Button variant="ghost" aria-pressed={appearance === "custom"} onClick={() => setAppearance("custom")}>
                <Palette size={16} aria-hidden="true" /> Custom CSS
              </Button>
            </div>
          </div>
          <div className="playground-preview-stage">
            <div className="workspace-renderer" data-width={previewWidth}>
              {document.fields.length > 0
                ? <PreviewRenderer key={editorKey} className={appearance === "custom" ? "playground-branded-form" : "playground-default-form"}
                    classNames={appearance === "custom" ? { ...rendererClasses, popup: "playground-branded-popup" } : rendererClasses} document={document} registry={playgroundRegistry} onSubmit={submit} />
                : <div className="workspace-empty"><p>Add a field in the editor to preview your form.</p>
                    <Button onClick={() => showPanel("editor")}>Back to editor</Button></div>}
            </div>
          </div>
          {appearance === "custom" && <Link className="playground-styling-link" href="/docs/controls/#style-sdk">Use custom classes in your app</Link>}
        </Tabs.Content>

        <Tabs.Content value="json" className="tab-panel workspace-panel">
          <div className="workspace-panel-heading">
            <div><h2>Form JSON</h2><p>Inspect the active document and validate or import a saved schema.</p></div>
            <Link href="/docs/documents/">JSON and migrations guide</Link>
          </div>
          <div className="workspace-json-grid">
            <section className="workspace-card" aria-label="Current form JSON">
              <h3>Current form</h3>
              <CodeBlock code={exported} label={`Schema v${document.schemaVersion}`} />
              <div className="button-row form-actions">
                <Button onClick={exportJson}>Export JSON</Button>
                <Button onClick={downloadJson}><Download size={16} aria-hidden="true" /> Download</Button>
              </div>
            </section>
            <section className="workspace-card" aria-label="Import form JSON">
              <h3>Import a document</h3>
              <label className="sr-only" htmlFor={jsonId}>Form document JSON</label>
              <Textarea id={jsonId} spellCheck={false} value={json}
                placeholder="Paste a saved form or choose a JSON file."
                onChange={event => { cancelRead(); setJson(event.currentTarget.value); setFeedback(undefined) }} />
              <div className="button-row form-actions">
                <Button variant="primary" onClick={() => loadJson(json)}>Import JSON</Button>
                <Button onClick={() => loadJson(json, true)}>Validate JSON</Button>
                <Button onClick={() => fileInput.current?.click()}>
                  <Upload size={16} aria-hidden="true" /> Choose file
                </Button>
                <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={event => {
                  const file = event.currentTarget.files?.[0]
                  event.currentTarget.value = ""
                  if (file) void readFile(file)
                }} />
              </div>
            </section>
          </div>
        </Tabs.Content>

        <Tabs.Content value="submission" className="tab-panel workspace-panel" forceMount>
          <div className="workspace-panel-heading">
            <div><h2>Submitted values</h2><p>Inspect the validated payload delivered to the host app.</p></div>
            <Link href="/docs/renderer/#answers">Submission contract</Link>
          </div>
          <div role="status" aria-atomic="true">
            {submission
              ? <CodeBlock code={JSON.stringify(submission, null, 2)} label="Submission payload" />
              : <div className="workspace-card workspace-empty"><p>Submit a preview to inspect its answers.</p><Button onClick={() => showPanel("preview")}>Open standalone preview</Button></div>}
          </div>
        </Tabs.Content>
      </Tabs.Root>
    </MotionConfig>
  )
}
