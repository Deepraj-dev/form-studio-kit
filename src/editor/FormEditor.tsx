"use client"

import { joinClasses } from "../join-classes.js"
import { Button, Dropdown, Input } from "../controls/index.js"
import { useEffect, useId, useMemo, useRef, useState } from "react"
import type { KeyboardEvent } from "react"
import { parseFormDocument } from "../document.js"
import type { FormDocument } from "../document.js"
import { groupFields } from "../layout.js"
import type { FieldRegistry } from "../registry.js"
import { builtInFields, FormRenderer } from "../renderer/index.js"
import type { FormRendererClassNames, SubmittedValues } from "../renderer/index.js"
import { addField, deleteField, duplicateField, getPalette } from "./document-edits.js"
import { FieldProperties } from "./FieldProperties.js"
import { FieldCanvas } from "./FieldCanvas.js"
import { historyShortcut, recordEdit, stepHistory } from "./history.js"
import type { HistoryDirection } from "./history.js"
import { useEditorHistory } from "./useEditorHistory.js"

export type FormEditorClassNames = Partial<Record<
  "history" | "workspace" | "palette" | "paletteButton" | "canvas" | "group" | "field" | "fieldButton" |
  "dragHandle" | "dragPreview" | "properties" | "preview", string | undefined
>>

export interface FormEditorProps {
  className?: string | undefined
  classNames?: FormEditorClassNames | undefined
  showPreview?: boolean
  previewClassName?: string | undefined
  previewClassNames?: FormRendererClassNames | undefined
  document: FormDocument
  onChange: (document: FormDocument) => void
  registry?: FieldRegistry
  onPreviewSubmit?: (values: SubmittedValues) => void
}

/** Edit a document controlled by the host, using the same registry as its renderer. */
export function FormEditor(props: FormEditorProps) {
  return <EditorInstance key={props.document.id} {...props} />
}

function EditorInstance({
  document, onChange, registry = builtInFields, onPreviewSubmit, className, classNames, showPreview = true,
  previewClassName, previewClassNames,
}: FormEditorProps) {
  const id = useId()
  const palette = useMemo(() => getPalette(registry), [registry])
  const paletteRef = useRef<HTMLElement>(null)
  const fieldButtons = useRef(new Map<string, HTMLButtonElement>())
  const [selectedId, setSelectedId] = useState<string | undefined>()
  const focusRequest = useRef<{ document: FormDocument; fieldId: string | undefined }>(undefined)
  const [titleDraft, setTitleDraft] = useState<{ source: string; value: string; revision: number }>()
  const [paletteError, setPaletteError] = useState<string>()
  const [destinationSection, setDestinationSection] = useState("")
  const [submitted, setSubmitted] = useState<FormDocument>()
  const [historyStatus, setHistoryStatus] = useState<{ document: FormDocument; message: string }>()
  const { history, stage, closeGroup } = useEditorHistory(document, onChange)
  const selected = document.fields.find(field => field.id === selectedId)
    ?? groupFields(document).find(group => group.fields.length > 0)?.fields[0]
  const addToSection = document.sections?.some(section => section.id === destinationSection) ? destinationSection : ""
  const invalidTitle = titleDraft?.source === document.title && titleDraft.revision === history.revision ? titleDraft : undefined

  useEffect(() => {
    const request = focusRequest.current
    focusRequest.current = undefined
    if (request?.document !== document) return
    const target = request.fieldId === undefined
      ? paletteRef.current?.querySelector<HTMLButtonElement>("button:not([disabled])")
      : fieldButtons.current.get(request.fieldId)
    target?.focus()
  }, [document])

  function commit(change: { document: FormDocument; selectedId: string | undefined }) {
    setSelectedId(change.selectedId)
    focusRequest.current = { document: change.document, fieldId: change.selectedId }
    record(change.document, change.selectedId)
  }

  function record(next: FormDocument, selection: string | undefined, group?: string) {
    const edited = recordEdit(history, { document: next, selectedId: selection }, selected?.id, group)
    if (edited !== history) stage(edited)
  }

  function edit(next: FormDocument, group?: string) {
    record(next, selected?.id, group)
  }

  function replay(direction: HistoryDirection): boolean {
    const next = stepHistory(history, direction)
    if (!next) return false

    const fieldId = next.present.selectedId
    if (fieldId !== selected?.id) focusRequest.current = { document: next.present.document, fieldId }
    setSelectedId(fieldId)
    stage(next)
    const message = direction === "undo"
      ? `Change undone. ${next.past.length} undo steps remaining.`
      : `Change redone. ${next.future.length} redo steps remaining.`
    setHistoryStatus({ document: next.present.document, message })
    return true
  }

  function onHistoryKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented) return
    const direction = historyShortcut({
      key: event.key,
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      isComposing: event.nativeEvent.isComposing,
    })
    if (direction && replay(direction)) event.preventDefault()
  }

  function create(item: (typeof palette)[number]) {
    if (!item.config) return
    const change = addField(document, item.type, item.label, item.config, addToSection || undefined)
    const result = parseFormDocument(change.document, registry)
    if (!result.success) {
      setPaletteError(result.issues.map(issue => issue.message).join(" "))
      return
    }

    setPaletteError(undefined)
    commit({ ...change, document: result.document })
  }

  function editTitle(value: string) {
    if (!value.trim()) {
      setTitleDraft({ source: document.title, value, revision: history.revision })
      return
    }

    setTitleDraft(undefined)
    edit({ ...document, title: value }, "form:title")
  }

  return (
    <div className={joinClasses("fsk-editor", className)}>
      <div onKeyDown={onHistoryKeyDown} onBlur={closeGroup}>
        <div className={joinClasses("fsk-editor__history", classNames?.history)} role="group" aria-label="Edit history">
          <Button type="button" aria-disabled={history.past.length === 0}
            aria-keyshortcuts="Control+Z Meta+Z" onClick={() => replay("undo")}>Undo</Button>
          <Button type="button" aria-disabled={history.future.length === 0}
            aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y" onClick={() => replay("redo")}>Redo</Button>
          <span role="status" className="fsk-editor__sr-only">
            {historyStatus?.document === document && historyStatus.message}
          </span>
        </div>
        <div className={joinClasses("fsk-editor__workspace", classNames?.workspace)}>
          <section ref={paletteRef} className={joinClasses("fsk-editor__panel fsk-editor__palette-panel", classNames?.palette)} aria-labelledby={`${id}-palette`} tabIndex={-1}>
            <h2 id={`${id}-palette`}>Field palette</h2>
            {palette.length === 0 && <p>No field types are registered.</p>}
            {Boolean(document.sections?.length) && (
              <label>
                Add fields to
                <Dropdown value={addToSection} onValueChange={setDestinationSection}
                  options={[
                    { value: "", label: "Unsectioned fields" },
                    ...(document.sections ?? []).map(section => ({ value: section.id, label: section.title })),
                  ]} />
              </label>
            )}
            <ul className="fsk-editor__list">
              {palette.map(item => (
                <li key={item.type}>
                  <Button type="button" className={classNames?.paletteButton} disabled={!item.config} onClick={() => create(item)}>Add {item.label}</Button>
                  {!item.config && <small>Needs valid initial configuration.</small>}
                </li>
              ))}
            </ul>
            {paletteError && <p role="alert" className="fsk-editor__errors">{paletteError}</p>}
          </section>

          <section className={joinClasses("fsk-editor__panel fsk-editor__canvas-panel", classNames?.canvas)} aria-labelledby={`${id}-canvas`} tabIndex={-1}>
            <h2 id={`${id}-canvas`}>Canvas</h2>
            <label>
              Form title
              <Input value={invalidTitle?.value ?? document.title} aria-invalid={Boolean(invalidTitle) || undefined}
                aria-describedby={invalidTitle ? `${id}-title-error` : undefined}
                onChange={event => editTitle(event.currentTarget.value)} />
            </label>
            {invalidTitle && <p id={`${id}-title-error`} role="alert" className="fsk-editor__errors">Enter a form title.</p>}
            {document.fields.length === 0 && <p>Choose a field from the palette to start your form.</p>}
            <FieldCanvas classNames={classNames} document={document} registry={registry} selectedId={selected?.id} onChange={edit}
              revision={history.revision} onMove={(next, fieldId) => {
                setSelectedId(fieldId)
                record(next, fieldId)
              }}
              onSelect={setSelectedId} registerFieldButton={(fieldId, button) => {
                if (button) fieldButtons.current.set(fieldId, button)
                else fieldButtons.current.delete(fieldId)
              }} />
          </section>

          <section className={joinClasses("fsk-editor__panel fsk-editor__properties-panel", classNames?.properties)} aria-labelledby={`${id}-properties`} tabIndex={-1}>
            <h2 id={`${id}-properties`}>Field properties</h2>
            {selected ? (
              <FieldProperties key={selected.id} document={document} field={selected} registry={registry} onChange={edit}
                revision={history.revision}
                onDuplicate={() => {
                  const change = duplicateField(document, selected.id)
                  if (change) commit(change)
                }}
                onDelete={() => {
                  const change = deleteField(document, selected.id)
                  if (change) commit(change)
                }} />
            ) : <p>Add a field to edit its properties.</p>}
          </section>
        </div>
      </div>

      {showPreview && <section className={joinClasses("fsk-editor__panel fsk-editor__preview", classNames?.preview)} aria-labelledby={`${id}-preview`} tabIndex={-1}>
        <h2 id={`${id}-preview`}>Live preview</h2>
        {document.fields.length === 0 ? <p>Fields will appear here as you add them.</p> : (
          <FormRenderer className={previewClassName} classNames={previewClassNames} document={document} registry={registry} submitLabel="Submit preview"
            onSubmit={values => {
              setSubmitted(document)
              onPreviewSubmit?.(values)
            }} />
        )}
        {submitted === document && <p role="status">Preview submitted.</p>}
      </section>}
    </div>
  )
}
