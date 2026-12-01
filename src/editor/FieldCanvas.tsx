import { joinClasses } from "../join-classes.js"
import type { FormEditorClassNames } from "./FormEditor.js"
import { Button, Input } from "../controls/index.js"
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react"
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

const useCommitLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

interface FieldCanvasProps {
  classNames: FormEditorClassNames | undefined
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
  grabX: number
  grabY: number
}

export function FieldCanvas({
  document, registry, selectedId, revision, onChange, onMove, onSelect, registerFieldButton, classNames,
}: FieldCanvasProps) {
  const id = useId()
  const groups = useMemo(() => groupFields(document), [document])
  const canvas = useRef<HTMLDivElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const handleButtons = useRef(new Map<string, HTMLButtonElement>())
  const sectionInputs = useRef(new Map<string, HTMLInputElement>())
  const pointer = useRef<PointerGesture | undefined>(undefined)
  const dragPreview = useRef<HTMLDivElement | null>(null)
  const motion = useRef<Animation[]>([])
  const dropLayout = useRef<{ document: FormDocument; positions: Map<string, DOMRect> } | undefined>(undefined)
  const focusRequest = useRef<{ fieldId: string; preventScroll: boolean } | { sectionId: string | undefined } | undefined>(undefined)
  const [drag, setSession] = useState<ReorderSession>()
  const session = drag?.document === document && drag.revision === revision ? drag : undefined
  const [announcement, announce] = useState("")

  useEffect(() => () => {
    const gesture = pointer.current
    if (gesture?.document === document && gesture.revision === revision) {
      if (gesture.frame !== undefined) gesture.view.cancelAnimationFrame(gesture.frame)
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
      target.focus({ preventScroll: "fieldId" in focus && focus.preventScroll })
    }
  }, [document])

  useEffect(() => {
    if (session?.mode !== "keyboard") return
    canvas.current?.querySelector("[data-fsk-target]")?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [session])

  useCommitLayoutEffect(() => {
    const pending = dropLayout.current
    dropLayout.current = undefined
    const root = canvas.current
    if (pending?.document !== document || !root) return

    for (const row of Array.from(root.querySelectorAll<HTMLElement>(":scope > section > ol > li[data-fsk-slot]"))) {
      const before = pending.positions.get(row.dataset.fskSlot ?? "")
      if (!before || typeof row.animate !== "function") continue
      const after = row.getBoundingClientRect()
      const x = before.left - after.left
      const y = before.top - after.top
      if (Math.abs(x) + Math.abs(y) < 1) continue
      const animation = row.animate([
        { transform: `translate(${x}px, ${y}px)` },
        { transform: "none" },
      ], { duration: 190, easing: "cubic-bezier(.2,.75,.25,1)" })
      motion.current.push(animation)
      animation.onfinish = () => { motion.current = motion.current.filter(item => item !== animation) }
    }
  }, [document])

  useEffect(() => () => {
    for (const animation of motion.current) animation.cancel()
  }, [])

  function finish(fieldId: string, destination: FieldDestination | undefined, gesture?: PointerGesture) {
    const field = document.fields.find(field => field.id === fieldId)
    const edited = destination && moveField(document, fieldId, destination)
    setSession(undefined)
    if (!edited || !field || !destination) {
      announce("Field position unchanged.")
      return
    }

    const placement = describeDestination(groups, fieldId, destination)
    announce(`Moved ${field.label} to ${placement}.`)
    if (gesture && canvas.current && !gesture.view.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const positions = new Map<string, DOMRect>()
      for (const row of Array.from(canvas.current.querySelectorAll<HTMLElement>(":scope > section > ol > li[data-fsk-slot]"))) {
        const id = row.dataset.fskSlot
        if (id) positions.set(id, id === fieldId && dragPreview.current ? dragPreview.current.getBoundingClientRect() : row.getBoundingClientRect())
      }
      dropLayout.current = { document: edited, positions }
    }
    focusRequest.current = { fieldId, preventScroll: Boolean(gesture) }
    onMove(edited, fieldId)
  }

  function cancel() {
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

  const placePreview = useCallback((gesture: PointerGesture) => {
    const preview = dragPreview.current
    if (!preview) return
    const { x, y, view, overlayWidth, overlayHeight } = gesture
    const left = Math.max(8, Math.min(x - gesture.grabX, view.innerWidth - overlayWidth - 8))
    const top = Math.max(8, Math.min(y - gesture.grabY, view.innerHeight - overlayHeight - 8))
    preview.style.transform = `translate3d(${left}px, ${top}px, 0)`
  }, [])

  const registerDragPreview = useCallback((element: HTMLDivElement | null) => {
    dragPreview.current = element
    const gesture = pointer.current
    if (element && gesture) {
      gesture.overlayHeight = element.offsetHeight
      placePreview(gesture)
    }
  }, [placePreview])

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

    const row = event.currentTarget.closest("[data-fsk-slot]")?.getBoundingClientRect()
    if (!row) return
    for (const animation of motion.current) animation.cancel()
    motion.current = []

    pointer.current = {
      document, revision, pointerId: event.pointerId, fieldId, x: event.clientX, y: event.clientY, active: false,
      view, frame: undefined, lastFrame: undefined, containers: [],
      overlayWidth: row.width, overlayHeight: row.height,
      grabX: event.clientX - row.left, grabY: event.clientY - row.top,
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

    gesture.x = event.clientX
    gesture.y = event.clientY
    placePreview(gesture)
    finish(gesture.fieldId, pointerDestination(canvas.current, gesture.x, gesture.y, gesture.fieldId), gesture)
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
    <div ref={canvas} data-fsk-canvas="" data-fsk-dragging={session?.mode === "pointer" || undefined} className="fsk-editor__canvas">
      <Button type="button" ref={addButton} onClick={() => {
        const change = addSection(document)
        focusRequest.current = { sectionId: change.sectionId }
        onChange(change.document)
      }}>Add section</Button>
      <p id={`${id}-instructions`} className="fsk-editor__sr-only">
        Drag the reorder handle or press Space or Enter to pick up a field. Press Up or Down to move through positions
        and sections. Press Space or Enter to drop, or Escape to cancel.
      </p>
      <p role="status" className="fsk-editor__sr-only">{announcement}</p>

      {groups.map(({ section, fields }) => {
        const sectionId = section?.id
        const groupTitle = section?.title ?? "Unsectioned fields"
        const atEnd = sameDestination(session?.destination, { sectionId, beforeId: undefined })

        return (
          <section className={joinClasses("fsk-editor__group", classNames?.group)} key={sectionId ?? ""} aria-label={groupTitle}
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
                  <li className={joinClasses("fsk-editor__field", classNames?.field)} key={field.id} data-fsk-slot={field.id} data-field-type={field.type}
                    data-fsk-picked={picked || undefined}
                    data-fsk-target={sameDestination(session?.destination, { sectionId, beforeId: field.id }) || undefined}>
                    <Button type="button" className={joinClasses("fsk-editor__field-button", classNames?.fieldButton)} aria-pressed={field.id === selectedId}
                      ref={button => { registerFieldButton(field.id, button) }}
                      onClick={() => onSelect(field.id)}>
                      <span>{field.label}</span>
                      <small>{getRegistryEntry(registry, field.type)?.label ?? field.type}</small>
                    </Button>
                    <Button type="button" className={joinClasses("fsk-editor__handle", classNames?.dragHandle)}
                      aria-label={`Reorder ${field.label}`} aria-describedby={`${id}-instructions`}
                      aria-pressed={picked}
                      ref={button => {
                        if (button) handleButtons.current.set(field.id, button)
                        else handleButtons.current.delete(field.id)
                      }}
                      onClick={event => {
                        if (event.detail === 0) activateKeyboard(field.id, field.label)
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
        <div className={joinClasses("fsk-editor__drag-preview", classNames?.dragPreview)} aria-hidden="true" style={{ width: pointerGesture.overlayWidth }}
          ref={registerDragPreview}>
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
