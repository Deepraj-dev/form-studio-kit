"use client"

import { useEffect, useId, useMemo, useRef, useState } from "react"
import { parseFormDocument } from "../document.js"
import type { FormDocument } from "../document.js"
import { groupFields } from "../layout.js"
import type { FieldRegistry } from "../registry.js"
import { builtInFields, FormRenderer } from "../renderer/index.js"
import type { SubmittedValues } from "../renderer/index.js"
import { addField, deleteField, duplicateField, getPalette } from "./document-edits.js"
import { FieldProperties } from "./FieldProperties.js"
import { FieldCanvas } from "./FieldCanvas.js"

export interface FormEditorProps {
  document: FormDocument
  onChange: (document: FormDocument) => void
  registry?: FieldRegistry
  onPreviewSubmit?: (values: SubmittedValues) => void
}

/** Edit a document controlled by the host, using the same registry as its renderer. */
export function FormEditor(props: FormEditorProps) {
  return <EditorInstance key={props.document.id} {...props} />
}

function EditorInstance({ document, onChange, registry = builtInFields, onPreviewSubmit }: FormEditorProps) {
  const id = useId()
  const palette = useMemo(() => getPalette(registry), [registry])
  const paletteRef = useRef<HTMLElement>(null)
  const fieldButtons = useRef(new Map<string, HTMLButtonElement>())
  const [selectedId, setSelectedId] = useState<string | undefined>()
  const [focusRequest, setFocusRequest] = useState<{ fieldId: string | undefined }>()
  const [titleDraft, setTitleDraft] = useState<{ source: string; value: string }>()
  const [paletteError, setPaletteError] = useState<string>()
  const [destinationSection, setDestinationSection] = useState("")
  const [submitted, setSubmitted] = useState<FormDocument>()
  const selected = document.fields.find(field => field.id === selectedId)
    ?? groupFields(document).find(group => group.fields.length > 0)?.fields[0]
  const addToSection = document.sections?.some(section => section.id === destinationSection) ? destinationSection : ""
  const invalidTitle = titleDraft?.source === document.title ? titleDraft : undefined

  useEffect(() => {
    if (!focusRequest) return
    const target = focusRequest.fieldId === undefined
      ? paletteRef.current?.querySelector<HTMLButtonElement>("button:not([disabled])")
      : fieldButtons.current.get(focusRequest.fieldId)
    target?.focus()
  }, [focusRequest])

  function commit(change: { document: FormDocument; selectedId: string | undefined }) {
    setSelectedId(change.selectedId)
    setFocusRequest({ fieldId: change.selectedId })
    onChange(change.document)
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
      setTitleDraft({ source: document.title, value })
      return
    }

    setTitleDraft(undefined)
    onChange({ ...document, title: value })
  }

  return (
    <div className="rsk-editor">
      <div className="rsk-editor__workspace">
        <section ref={paletteRef} className="rsk-editor__panel" aria-labelledby={`${id}-palette`}>
          <h2 id={`${id}-palette`}>Field palette</h2>
          {palette.length === 0 && <p>No field types are registered.</p>}
          {Boolean(document.sections?.length) && (
            <label>
              Add fields to
              <select value={addToSection} onChange={event => setDestinationSection(event.currentTarget.value)}>
                <option value="">Unsectioned fields</option>
                {document.sections?.map(section => <option key={section.id} value={section.id}>{section.title}</option>)}
              </select>
            </label>
          )}
          <ul className="rsk-editor__list">
            {palette.map(item => (
              <li key={item.type}>
                <button type="button" disabled={!item.config} onClick={() => create(item)}>Add {item.label}</button>
                {!item.config && <small>Needs valid initial configuration.</small>}
              </li>
            ))}
          </ul>
          {paletteError && <p role="alert" className="rsk-editor__errors">{paletteError}</p>}
        </section>

        <section className="rsk-editor__panel" aria-labelledby={`${id}-canvas`}>
          <h2 id={`${id}-canvas`}>Canvas</h2>
          <label>
            Form title
            <input value={invalidTitle?.value ?? document.title} aria-invalid={Boolean(invalidTitle) || undefined}
              aria-describedby={invalidTitle ? `${id}-title-error` : undefined}
              onChange={event => editTitle(event.currentTarget.value)} />
          </label>
          {invalidTitle && <p id={`${id}-title-error`} role="alert" className="rsk-editor__errors">Enter a form title.</p>}
          {document.fields.length === 0 && <p>Choose a field from the palette to start your form.</p>}
          <FieldCanvas document={document} registry={registry} selectedId={selected?.id} onChange={onChange}
            onSelect={setSelectedId} registerFieldButton={(fieldId, button) => {
              if (button) fieldButtons.current.set(fieldId, button)
              else fieldButtons.current.delete(fieldId)
            }} />
        </section>

        <section className="rsk-editor__panel" aria-labelledby={`${id}-properties`}>
          <h2 id={`${id}-properties`}>Field properties</h2>
          {selected ? (
            <FieldProperties key={selected.id} document={document} field={selected} registry={registry} onChange={onChange}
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

      <section className="rsk-editor__panel rsk-editor__preview" aria-labelledby={`${id}-preview`}>
        <h2 id={`${id}-preview`}>Live preview</h2>
        {document.fields.length === 0 ? <p>Fields will appear here as you add them.</p> : (
          <FormRenderer document={document} registry={registry} submitLabel="Submit preview"
            onSubmit={values => {
              setSubmitted(document)
              onPreviewSubmit?.(values)
            }} />
        )}
        {submitted === document && <p role="status">Preview submitted.</p>}
      </section>
    </div>
  )
}
