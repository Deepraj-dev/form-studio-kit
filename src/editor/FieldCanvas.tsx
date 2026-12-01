import { Button, Input } from "../controls/index.js"
import { useEffect, useId, useRef, useState } from "react"
import type { PointerEvent } from "react"
import { createPortal } from "react-dom"
import type { FormDocument, FormSection } from "../document.js"
import { groupFields } from "../layout.js"
import type { FieldRegistry } from "../registry.js"
import { getRegistryEntry } from "../registry.js"
import { addSection, removeSection } from "./document-edits.js"
import { autoScroll, scrollContainers, currentDestination, describeDestination, moveField, pointerDestination, sameDestination, stepDestination } from "./reorder.js"
import type { FieldDestination } from "./reorder.js"
import type { EditorChange } from "./history.js"

interface FieldCanvasProps {
  document: FormDocument
  registry: FieldRegistry
  selectedId: string | undefined
  revision: number
  onChange: EditorChange
  onMove: (document: FormDocument, fieldId: string) => void
  onSelect: (id: string) => void
  registerFieldButton: (id: string, button: HTMLButtonElement | null) => void
}

interface ReorderSession {
  document: FormDocument
  revision: number
  mode: "keyboard" | "pointer"
  fieldId: string
  destination: FieldDestination | undefined
}

interface PointerGesture {
  document: FormDocument
  revision: number
  pointerId: number
  fieldId: string
  x: number
  y: number
  active: boolean
  view: Window
  frame: number | undefined
  lastFrame: number | undefined
  containers: Element[]
  overlayWidth: number
  overlayHeight: number
}

export function FieldCanvas({
  document, registry, selectedId, revision, onChange, onMove, onSelect, registerFieldButton,
}: FieldCanvasProps) {
  const id = useId()
  const groups = groupFields(document)
  const canvas = useRef<HTMLDivElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const handleButtons = useRef(new Map<string, HTMLButtonElement>())
  const sectionInputs = useRef(new Map<string, HTMLInputElement>())
  const pointer = useRef<PointerGesture | undefined>(undefined)
  const dragPreview = useRef<HTMLDivElement | null>(null)
  const suppressClick = useRef(false)
  const focusRequest = useRef<{ fieldId: string } | { sectionId: string | undefined } | undefined>(undefined)
  const [drag, setSession] = useState<ReorderSession>()
  const session = drag?.document === document && drag.revision === revision ? drag : undefined
  const [announcement, announce] = useState("")

  useEffect(() => () => {
    const gesture = pointer.current
    if (gesture?.document === document && gesture.revision === revision) {
      if (gesture.frame !== undefined) gesture.view.cancelAnimationFrame(gesture.frame)
      if (gesture.active) suppressClick.current = true
      pointer.current = undefined
    }
  }, [document, revision])

  useEffect(() => {
    const focus = focusRequest.current
    if (!focus) return

    const target = "fieldId" in focus
      ? handleButtons.current.get(focus.fieldId)
      : focus.sectionId === undefined ? addButton.current : sectionInputs.current.get(focus.sectionId)
    if (target) {
      focusRequest.current = undefined
      target.focus()
    }
  }, [document])

  useEffect(() => {
    if (session?.mode !== "keyboard") return
    canvas.current?.querySelector("[data-fsk-target]")?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [session])

  function finish(fieldId: string, destination: FieldDestination | undefined) {
    const field = document.fields.find(field => field.id === fieldId)
    const edited = destination && moveField(document, fieldId, destination)
    setSession(undefined)
    if (!edited || !field || !destination) {
      announce("Field position unchanged.")
      return
    }

    const placement = describeDestination(groups, fieldId, destination)
    announce(`Moved ${field.label} to ${placement}.`)
    focusRequest.current = { fieldId }
    onMove(edited, fieldId)
  }

  function cancel() {
    if (pointer.current?.active) suppressClick.current = true
    stopPointer()
    setSession(undefined)
    announce("Reordering canceled.")
  }

  function activateKeyboard(fieldId: string, label: string) {
    if (session?.mode === "keyboard" && session.fieldId === fieldId) {
      finish(fieldId, session.destination)
      return
    }
    const destination = currentDestination(groups, fieldId)
    if (!destination) return
    setSession({ document, revision, mode: "keyboard", fieldId, destination })
    announce(`Picked up ${label}. Use Up or Down to choose a new position.`)
  }

  function stopPointer() {
    const gesture = pointer.current
    if (gesture?.frame !== undefined) gesture.view.cancelAnimationFrame(gesture.frame)
    pointer.current = undefined
  }

  function placePreview(gesture: PointerGesture) {
    const preview = dragPreview.current
    if (!preview) return
    const { x, y, view, overlayWidth, overlayHeight } = gesture
    const left = Math.max(8, Math.min(x + 14, view.innerWidth - overlayWidth - 8))
    const top = Math.max(8, Math.min(y + 12, view.innerHeight - overlayHeight - 8))
    preview.style.transform = `translate3d(${left}px, ${top}px, 0)`
  }

  function queuePointerFrame(gesture: PointerGesture) {
    if (gesture.frame !== undefined || !canvas.current) return
    gesture.frame = gesture.view.requestAnimationFrame(time => {
      gesture.frame = undefined
      if (pointer.current !== gesture || !canvas.current) return
      const frameScale = gesture.lastFrame === undefined ? 1 : Math.min(2, (time - gesture.lastFrame) / (1000 / 60))
      const scrolled = autoScroll(gesture.containers, gesture.x, gesture.y, frameScale)
      gesture.lastFrame = scrolled ? time : undefined
      const destination = pointerDestination(canvas.current, gesture.x, gesture.y, gesture.fieldId)
      setSession(previous => previous?.document === gesture.document && previous.revision === gesture.revision
        && previous.mode === "pointer" && previous.fieldId === gesture.fieldId && sameDestination(previous.destination, destination)
        ? previous : { document: gesture.document, revision: gesture.revision, mode: "pointer", fieldId: gesture.fieldId, destination })
      placePreview(gesture)
      if (scrolled) queuePointerFrame(gesture)
    })
  }

  function startPointer(event: PointerEvent<HTMLButtonElement>, fieldId: string) {
    const view = event.currentTarget.ownerDocument.defaultView
    if (!event.isPrimary || event.button !== 0 || !view || !canvas.current
      || (pointer.current?.document === document && pointer.current.revision === revision)) return

    suppressClick.current = false
    pointer.current = {
      document, revision, pointerId: event.pointerId, fieldId, x: event.clientX, y: event.clientY, active: false,
      view, frame: undefined, lastFrame: undefined, containers: [],
      overlayWidth: Math.max(0, Math.min(240, view.innerWidth - 16)), overlayHeight: 0,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function trackPointer(event: PointerEvent<HTMLButtonElement>) {
    const gesture = pointer.current
    if (!gesture || gesture.document !== document || gesture.revision !== revision
      || gesture.pointerId !== event.pointerId || !canvas.current) return
    if (!gesture.active) {
      const threshold = event.pointerType === "touch" ? 8 : 5
      if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < threshold) return
      gesture.active = true
      gesture.containers = scrollContainers(canvas.current)
    }

    gesture.x = event.clientX
    gesture.y = event.clientY
    queuePointerFrame(gesture)
  }

  function endPointer(event: PointerEvent<HTMLButtonElement>) {
    const gesture = pointer.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    stopPointer()
    if (!gesture.active || gesture.document !== document || gesture.revision !== revision || !canvas.current) return

    suppressClick.current = true
    finish(gesture.fieldId, pointerDestination(canvas.current, event.clientX, event.clientY, gesture.fieldId))
  }

  function losePointer(event: PointerEvent<HTMLButtonElement>) {
    const gesture = pointer.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    if (gesture.active && gesture.document === document && gesture.revision === revision) cancel()
    else stopPointer()
  }

  function renameSection(section: FormSection, title: string) {
    const sections = document.sections?.map(item => item.id === section.id ? { ...item, title } : item)
    onChange({ ...document, sections }, `section:${section.id}:title`)
  }

  const movingField = session?.mode === "pointer" ? document.fields.find(field => field.id === session.fieldId) : undefined
  const pointerGesture = pointer.current

  return (
    <div ref={canvas} data-fsk-canvas="" className="fsk-editor__canvas">
      <Button type="button" ref={addButton} onClick={() => {
        const change = addSection(document)
        focusRequest.current = { sectionId: change.sectionId }
        onChange(change.document)
      }}>Add section</Button>
      <p id={`${id}-instructions`} className={document.fields.length === 0 ? "fsk-editor__sr-only" : undefined}>
        Drag the reorder handle or press Space or Enter to pick up a field. Press Up or Down to move through positions
        and sections. Press Space or Enter to drop, or Escape to cancel.
      </p>
      <p role="status" className="fsk-editor__sr-only">{announcement}</p>

      {groups.map(({ section, fields }) => {
        const sectionId = section?.id
        const groupTitle = section?.title ?? "Unsectioned fields"
        const atEnd = sameDestination(session?.destination, { sectionId, beforeId: undefined })

        return (
          <section className="fsk-editor__group" key={sectionId ?? ""} aria-label={groupTitle}
            data-fsk-group={sectionId ?? ""}
            data-fsk-drag-over={session?.destination ? session.destination.sectionId === sectionId || undefined : undefined}>
            {section ? (
              <SectionHeader key={section.id} section={section} revision={revision} registerInput={input => {
                if (input) sectionInputs.current.set(section.id, input)
                else sectionInputs.current.delete(section.id)
              }} onRename={title => renameSection(section, title)} onRemove={() => {
                focusRequest.current = { sectionId: undefined }
                onChange(removeSection(document, section.id))
              }} />
            ) : <h3>{groupTitle}</h3>}
            <ol className="fsk-editor__list">
              {fields.map(field => {
                const picked = session?.fieldId === field.id
                return (
                  <li className="fsk-editor__field" key={field.id} data-fsk-slot={field.id}
                    data-fsk-picked={picked || undefined}
                    data-fsk-target={sameDestination(session?.destination, { sectionId, beforeId: field.id }) || undefined}>
                    <Button type="button" className="fsk-editor__field-button" aria-pressed={field.id === selectedId}
                      ref={button => { registerFieldButton(field.id, button) }}
                      onClick={() => onSelect(field.id)}>
                      <span>{field.label}</span>
                      <small>{getRegistryEntry(registry, field.type)?.label ?? field.type}</small>
                    </Button>
                    <Button type="button" className="fsk-editor__handle"
                      aria-label={`Reorder ${field.label}`} aria-describedby={`${id}-instructions`}
                      aria-pressed={picked}
                      ref={button => {
                        if (button) handleButtons.current.set(field.id, button)
                        else handleButtons.current.delete(field.id)
                      }}
                      onClick={event => {
                        if (event.detail > 0 && suppressClick.current) {
                          suppressClick.current = false
                          return
                        }
                        activateKeyboard(field.id, field.label)
                      }}
                      onPointerDown={event => startPointer(event, field.id)}
                      onPointerMove={trackPointer} onPointerUp={endPointer}
                      onPointerCancel={losePointer} onLostPointerCapture={losePointer}
                      onBlur={() => {
                        if (picked && session.mode === "keyboard") {
                          setSession(undefined)
                          announce("Reordering canceled.")
                        }
                      }}
                      onKeyDown={event => {
                        if (!picked) return
                        if (event.key === "Escape") {
                          event.preventDefault()
                          cancel()
                          if (session.mode === "keyboard") {
                            event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" })
                          }
                          return
                        }
                        if (session.mode !== "keyboard" || !session.destination
                          || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return

                        event.preventDefault()
                        const destination = stepDestination(groups, field.id, session.destination,
                          event.key === "ArrowUp" ? -1 : 1)
                        if (sameDestination(destination, session.destination)) return
                        setSession({ ...session, destination })
                        announce(`${field.label}, ${describeDestination(groups, field.id, destination)}.`)
                      }}>
                      <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
                        <circle cx="6" cy="3" r="1.15" /><circle cx="10" cy="3" r="1.15" />
                        <circle cx="6" cy="8" r="1.15" /><circle cx="10" cy="8" r="1.15" />
                        <circle cx="6" cy="13" r="1.15" /><circle cx="10" cy="13" r="1.15" />
                      </svg>
                    </Button>
                  </li>
                )
              })}
              <li className="fsk-editor__drop-end" aria-hidden="true" data-fsk-slot=""
                data-fsk-target={atEnd || undefined}>{fields.length === 0 && "Drop a field here"}</li>
            </ol>
          </section>
        )
      })}
      {movingField && pointerGesture && canvas.current && createPortal(
        <div className="fsk-editor__drag-preview" aria-hidden="true" style={{ width: pointerGesture.overlayWidth }}
          ref={element => {
            dragPreview.current = element
            if (element) {
              pointerGesture.overlayHeight = element.offsetHeight
              placePreview(pointerGesture)
            }
          }}>
          <strong>{movingField.label}</strong>
          <small>{getRegistryEntry(registry, movingField.type)?.label ?? movingField.type}</small>
        </div>,
        canvas.current.ownerDocument.body,
      )}
    </div>
  )
}

function SectionHeader({ section, revision, registerInput, onRename, onRemove }: {
  section: FormSection
  revision: number
  registerInput: (input: HTMLInputElement | null) => void
  onRename: (title: string) => void
  onRemove: () => void
}) {
  const id = useId()
  const [draft, setDraft] = useState<{ section: FormSection; revision: number; title: string }>()
  const invalid = draft?.section === section && draft.revision === revision ? draft : undefined
  return (
    <div className="fsk-editor__section-header">
      <label>
        Section title
        <Input ref={input => { registerInput(input) }} value={invalid?.title ?? section.title}
          aria-invalid={Boolean(invalid) || undefined} aria-describedby={invalid ? id : undefined}
          onChange={event => {
            const title = event.currentTarget.value
            if (!title.trim()) setDraft({ section, revision, title })
            else {
              setDraft(undefined)
              onRename(title)
            }
          }} />
      </label>
      <Button type="button" aria-label={`Remove section ${section.title}`} onClick={onRemove}>Remove section</Button>
      {invalid && <p id={id} role="alert" className="fsk-editor__errors">Enter a section title.</p>}
    </div>
  )
}
