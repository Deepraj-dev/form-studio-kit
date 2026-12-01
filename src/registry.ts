import type { ComponentType, JSXElementConstructor } from "react"
import type { z } from "zod"

export type JsonValue = null | boolean | number | string | JsonValue[] | JsonObject
// Optional schema properties may be absent. Present properties must pass JSON validation.
export type JsonObject = { [key: string]: JsonValue | undefined }
export type FieldValue = null | boolean | number | string

export interface FieldComponentProps<Config extends JsonObject> {
  config: Readonly<Config>
  inputId: string
  name: string
  value: FieldValue
  onChange: (value: FieldValue) => void
  required?: boolean
  invalid?: boolean
  errorId?: string
}

type PropertyControl<Value> =
  [Value] extends [never] ? never
  : [Value] extends [string] ? "text"
  : [Value] extends [number] ? "number"
  : [Value] extends [boolean] ? "checkbox"
  : never

export type EditableProperties<Config extends JsonObject> = {
  [Key in keyof Config]?: {
    label: string
    control: PropertyControl<NonNullable<Config[Key]>>
  }
}

export interface FieldDefinition<Config extends JsonObject> {
  label: string
  configSchema: z.ZodType<Config>
  component: ComponentType<FieldComponentProps<Config>>
  editableProperties?: EditableProperties<Config>
  getDefaultValue?: (config: Readonly<Config>) => FieldValue
  validate?: (value: FieldValue, config: Readonly<Config>) => string | undefined
}

/** Infer the React component's configuration props from its runtime schema. */
export function defineField<Config extends JsonObject>(
  definition: {
    configSchema: z.ZodType<Config>
  } & Omit<FieldDefinition<NoInfer<Config>>, "configSchema">,
): Readonly<FieldDefinition<Config>> {
  return Object.freeze(definition)
}

type RegistryEntry = {
  readonly configSchema: z.ZodType<JsonObject>
  readonly component: JSXElementConstructor<never>
  readonly label: string
  readonly getDefaultValue?: (config: never) => FieldValue
  readonly validate?: (value: FieldValue, config: never) => string | undefined
}

export type FieldRegistry = Readonly<Record<string, RegistryEntry>>

export function getRegistryEntry(registry: FieldRegistry, type: string): RegistryEntry | undefined {
  return Object.hasOwn(registry, type) ? registry[type] : undefined
}

export function createFieldRegistry<const Definitions extends FieldRegistry>(
  definitions: Definitions,
): Readonly<Definitions> {
  return Object.freeze({ ...definitions })
}
