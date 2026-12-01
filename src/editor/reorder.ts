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

export function pointerDestination(canvas: HTMLElement, x: number, y: number): FieldDestination | undefined {
  const root = canvas.getRootNode() as Document | ShadowRoot
  const slot = root.elementFromPoint?.(x, y)?.closest<HTMLElement>("[data-rsk-slot]")
  if (!slot || slot.closest("[data-rsk-canvas]") !== canvas) return undefined

  const bounds = slot.getBoundingClientRect()
  const after = Boolean(slot.dataset.rskSlot) && y >= bounds.top + bounds.height / 2
  return {
    sectionId: slot.dataset.rskSection || undefined,
    beforeId: after ? (slot.nextElementSibling?.getAttribute("data-rsk-slot") || undefined) : slot.dataset.rskSlot || undefined,
  }
}
