import type { FormDocument } from "../document.js"
import { groupFields } from "../layout.js"
import type { FieldGroup } from "../layout.js"

export interface FieldDestination {
  sectionId: string | undefined
  beforeId: string | undefined
}

export function sameDestination(left: FieldDestination | undefined, right: FieldDestination | undefined): boolean {
  return left?.sectionId === right?.sectionId && left?.beforeId === right?.beforeId
    && (left === undefined) === (right === undefined)
}

export function currentDestination(groups: readonly FieldGroup[], fieldId: string): FieldDestination | undefined {
  for (const group of groups) {
    const index = group.fields.findIndex(field => field.id === fieldId)
    if (index >= 0) return { sectionId: group.section?.id, beforeId: group.fields[index + 1]?.id }
  }
}

export function stepDestination(
  groups: readonly FieldGroup[],
  fieldId: string,
  from: FieldDestination,
  direction: -1 | 1,
): FieldDestination {
  const destinations = groups.flatMap(group => {
    const sectionId = group.section?.id
    return [
      ...group.fields.filter(field => field.id !== fieldId).map(field => ({ sectionId, beforeId: field.id })),
      { sectionId, beforeId: undefined },
    ]
  })
  const index = destinations.findIndex(destination => sameDestination(destination, from))
  return index < 0 ? from : destinations[index + direction] ?? from
}

export function describeDestination(groups: readonly FieldGroup[], fieldId: string, destination: FieldDestination) {
  const group = groups.find(group => group.section?.id === destination.sectionId)
  if (!group) return undefined

  const siblings = group.fields.filter(field => field.id !== fieldId)
  const index = destination.beforeId === undefined
    ? siblings.length
    : siblings.findIndex(field => field.id === destination.beforeId)
  if (index < 0) return undefined

  return `position ${index + 1} of ${siblings.length + 1} in ${group.section?.title ?? "Unsectioned fields"}`
}

export function moveField(document: FormDocument, fieldId: string, destination: FieldDestination): FormDocument | undefined {
  const groups = groupFields(document)
  const field = document.fields.find(field => field.id === fieldId)
  const target = groups.find(group => group.section?.id === destination.sectionId)
  if (!field || !target || destination.beforeId === fieldId
    || sameDestination(currentDestination(groups, fieldId), destination)) return undefined
  if (destination.beforeId !== undefined && !target.fields.some(item => item.id === destination.beforeId)) return undefined

  const next = field.sectionId === destination.sectionId ? field : { ...field }
  if (next !== field) {
    if (destination.sectionId === undefined) delete next.sectionId
    else next.sectionId = destination.sectionId
  }

  const fields = groups.flatMap(group => {
    const siblings = group.fields.filter(item => item.id !== fieldId)
    if (group !== target) return siblings

    const index = destination.beforeId === undefined
      ? siblings.length
      : siblings.findIndex(item => item.id === destination.beforeId)
    siblings.splice(index, 0, next)
    return siblings
  })

  return { ...document, fields }
}

export function pointerDestination(canvas: HTMLElement, x: number, y: number, pickedId: string): FieldDestination | undefined {
  const root = canvas.getRootNode() as Document | ShadowRoot
  const hit = root.elementFromPoint?.(x, y)
  let group = hit?.closest<HTMLElement>("[data-fsk-group]")
  if (!group && hit?.closest("[data-fsk-canvas]") === canvas) {
    const groups = canvas.querySelectorAll<HTMLElement>(":scope > [data-fsk-group]")
    for (let index = 1; index < groups.length; index++) {
      const previous = groups[index - 1]!
      const next = groups[index]!
      const bottom = previous.getBoundingClientRect().bottom
      const top = next.getBoundingClientRect().top
      if (y >= bottom && y <= top) {
        group = y < (bottom + top) / 2 ? previous : next
        break
      }
    }
  }
  if (!group || group.closest("[data-fsk-canvas]") !== canvas) return undefined

  // Keep the whole section usable, including row gaps and section padding.
  const rows = group.querySelectorAll<HTMLElement>(":scope > .fsk-editor__list > [data-fsk-slot]")
  let start = 0
  let end = rows.length
  while (start < end) {
    const middle = Math.floor((start + end) / 2)
    const row = rows[middle]!
    const bounds = row.getBoundingClientRect()
    if (y < bounds.top + bounds.height / 2) end = middle
    else start = middle + 1
  }
  const next = rows[start]?.dataset.fskSlot
  const beforeId = next === pickedId ? rows[start + 1]?.dataset.fskSlot : next
  return { sectionId: group.dataset.fskGroup || undefined, beforeId: beforeId || undefined }
}

export function scrollContainers(canvas: HTMLElement) {
  const document = canvas.ownerDocument
  const view = document.defaultView
  const containers: Element[] = []
  if (!view) return containers

  let ancestor: Element | null = canvas
  while (ancestor && ancestor !== document.scrollingElement) {
    if (/auto|scroll|overlay/.test(view.getComputedStyle(ancestor).overflowY)) containers.push(ancestor)
    const root = ancestor.getRootNode()
    ancestor = ancestor.parentElement ?? ("host" in root ? (root as ShadowRoot).host : null)
  }
  if (document.scrollingElement) containers.push(document.scrollingElement)
  return containers
}

export function autoScroll(containers: readonly Element[], x: number, y: number, frameScale: number) {
  for (const element of containers) {
    const view = element.ownerDocument.defaultView
    if (!view || element.scrollHeight <= element.clientHeight) continue
    const viewport = element === element.ownerDocument.scrollingElement
    const bounds = viewport
      ? { top: 0, bottom: view.innerHeight, left: 0, right: view.innerWidth }
      : element.getBoundingClientRect()
    const top = Math.max(0, bounds.top)
    const bottom = Math.min(view.innerHeight, bounds.bottom)
    if (bottom <= top || x < bounds.left || x > bounds.right || y < top || y > bottom) continue

    const edge = Math.min(76, (bottom - top) / 4)
    const towardTop = Math.max(0, 1 - (y - top) / edge)
    const towardBottom = Math.max(0, 1 - (bottom - y) / edge)
    if (towardTop === 0 && towardBottom === 0) continue
    const delta = Math.round(23 * (towardBottom ** 2 - towardTop ** 2) * frameScale)
    if (delta === 0) continue
    const previous = element.scrollTop
    element.scrollBy({ top: delta, behavior: "instant" })
    if (element.scrollTop !== previous) return true
  }
  return false
}
