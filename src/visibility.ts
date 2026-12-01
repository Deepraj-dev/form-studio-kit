import type { VisibilityRule } from "./document.js"
import type { FieldValue } from "./registry.js"

interface ConditionalField {
  id: string
  showWhen?: VisibilityRule | undefined
}

function indexDependents(fields: readonly ConditionalField[]) {
  const dependents = new Map<string, { id: string; rule: VisibilityRule }[]>()

  for (const { id, showWhen } of fields) {
    if (!showWhen) continue
    const item = { id, rule: showWhen }
    const siblings = dependents.get(showWhen.fieldId)
    if (siblings) siblings.push(item)
    else dependents.set(showWhen.fieldId, [item])
  }

  return dependents
}

export function cyclicVisibilityFields(fields: readonly ConditionalField[]): Set<string> {
  const sources = new Map(fields.map(field => [field.id, field.showWhen?.fieldId]))
  const visited = new Set<string>()
  const cyclic = new Set<string>()

  for (const field of fields) {
    if (!field.showWhen || visited.has(field.id)) continue
    const path = new Map<string, number>()
    let id: string | undefined = field.id
    while (id !== undefined && !visited.has(id)) {
      const loop = path.get(id)
      if (loop !== undefined) {
        for (const member of [...path.keys()].slice(loop)) cyclic.add(member)
        break
      }
      path.set(id, path.size)
      id = sources.get(id)
    }
    for (const member of path.keys()) visited.add(member)
  }

  return cyclic
}

export function blockedVisibilitySources(fields: readonly ConditionalField[], fieldId: string): Set<string> {
  const dependents = indexDependents(fields)
  const blocked = new Set([fieldId])

  for (const id of blocked) {
    for (const dependent of dependents.get(id) ?? []) blocked.add(dependent.id)
  }

  return blocked
}

export function visibleFieldIds(
  fields: readonly ConditionalField[],
  values: ReadonlyMap<string, FieldValue>,
): Set<string> {
  const dependents = indexDependents(fields)
  const visible = new Set(fields.filter(field => !field.showWhen).map(field => field.id))

  // Set iteration visits newly visible fields, so a hidden source never reveals its dependents.
  for (const id of visible) {
    const value = values.get(id)
    if (value === undefined || (typeof value === "number" && !Number.isFinite(value))) continue

    for (const { id: dependentId, rule } of dependents.get(id) ?? []) {
      if (rule.operator === "includes" || rule.operator === "notIncludes") {
        if (!Array.isArray(value) || typeof rule.value !== "string") continue
        if (value.includes(rule.value) === (rule.operator === "includes")) visible.add(dependentId)
      } else if ((value === rule.value) === (rule.operator === "equals")) {
        visible.add(dependentId)
      }
    }
  }

  return visible
}
