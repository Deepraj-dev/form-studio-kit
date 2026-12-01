import type { JsonValue } from "../registry.js"

export type SelectOption = { label: string; value: string }

export function readOptions(value: JsonValue | undefined): SelectOption[] {
  if (!Array.isArray(value)) return []
  return value.flatMap(option => (
    option && typeof option === "object" && !Array.isArray(option)
      && typeof option.label === "string" && typeof option.value === "string"
      ? [{ label: option.label, value: option.value }]
      : []
  ))
}
