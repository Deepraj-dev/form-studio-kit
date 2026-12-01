import { z } from "zod"
import { createFieldRegistry, defineField } from "../registry.js"
import type { FieldComponentProps, FieldValue, JsonObject } from "../registry.js"

function inputAttributes(props: FieldComponentProps<JsonObject>) {
  return {
    id: props.inputId,
    name: props.name,
    required: props.required,
    "aria-invalid": props.invalid || undefined,
    "aria-describedby": props.errorId,
  }
}

const textConfig = z.strictObject({
  defaultValue: z.string().optional(),
  placeholder: z.string().optional(),
})

const emailAddress = z.email()
const calendarDate = z.iso.date().refine(value => !value.startsWith("0000"))
const text = defineField({
  label: "Text",
  configSchema: textConfig,
  component: props => (
    <input {...inputAttributes(props)} type="text" placeholder={props.config.placeholder}
      value={typeof props.value === "string" ? props.value : ""}
      onChange={event => props.onChange(event.currentTarget.value)} />
  ),
  editableProperties: {
    placeholder: { label: "Placeholder", control: "text" },
    defaultValue: { label: "Default value", control: "text" },
  },
  getDefaultValue: config => config.defaultValue ?? "",
  validate: value => typeof value === "string" ? undefined : "Enter text.",
})

const email = defineField({
  label: "Email",
  configSchema: textConfig.extend({
    defaultValue: z.union([z.literal(""), emailAddress]).optional(),
  }),
  component: props => (
    <input {...inputAttributes(props)} type="email" placeholder={props.config.placeholder}
      value={typeof props.value === "string" ? props.value : ""}
      onChange={event => props.onChange(event.currentTarget.value)} />
  ),
  editableProperties: {
    placeholder: { label: "Placeholder", control: "text" },
    defaultValue: { label: "Default email", control: "text" },
  },
  getDefaultValue: config => config.defaultValue ?? "",
  validate: value => value === "" || emailAddress.safeParse(value).success
    ? undefined : "Enter a valid email address.",
})

function validateNumber(value: FieldValue, { min, max }: { min?: number | undefined; max?: number | undefined }) {
  if (value === null) return undefined
  if (typeof value !== "number" || !Number.isFinite(value)) return "Enter a valid number."
  if (min !== undefined && value < min) return `Enter a number of at least ${min}.`
  if (max !== undefined && value > max) return `Enter a number of at most ${max}.`
  return undefined
}

const number = defineField({
  label: "Number",
  configSchema: z.strictObject({
    defaultValue: z.number().optional(),
    min: z.number().optional(),
    max: z.number().optional(),
  }).refine(({ min, max }) => min === undefined || max === undefined || min <= max, {
    path: ["max"], message: "Maximum must be at least the minimum",
  }).refine(config => validateNumber(config.defaultValue ?? null, config) === undefined, {
    path: ["defaultValue"], message: "Default value must be within the configured range",
  }),
  component: props => (
    <input {...inputAttributes(props)} type="number" step="any" min={props.config.min} max={props.config.max}
      value={typeof props.value === "number" && Number.isFinite(props.value) ? props.value : ""}
      onInput={event => {
        const input = event.currentTarget
        props.onChange(input.validity.badInput ? NaN : input.value === "" ? null : input.valueAsNumber)
      }} />
  ),
  editableProperties: {
    min: { label: "Minimum", control: "number" },
    max: { label: "Maximum", control: "number" },
    defaultValue: { label: "Default value", control: "number" },
  },
  getDefaultValue: config => config.defaultValue ?? null,
  validate: validateNumber,
})

const select = defineField({
  label: "Select",
  initialConfig: {
    options: [
      { label: "Option 1", value: "option-1" },
      { label: "Option 2", value: "option-2" },
    ],
  },
  configSchema: z.strictObject({
    options: z.array(z.strictObject({
      label: z.string().trim().min(1),
      value: z.string().refine(value => value.trim().length > 0, "Expected a non-blank option value"),
    })).min(1),
    defaultValue: z.string().optional(),
  }).refine(({ options }) => new Set(options.map(option => option.value)).size === options.length, {
    path: ["options"], message: "Option values must be unique",
  }).refine(({ options, defaultValue }) => defaultValue === undefined
    || options.some(option => option.value === defaultValue), {
    path: ["defaultValue"], message: "Default value must match an option",
  }),
  component: props => (
    <select {...inputAttributes(props)} value={typeof props.value === "string" ? props.value : ""}
      onChange={event => props.onChange(event.currentTarget.value || null)}>
      <option value="">Choose an option</option>
      {props.config.options.map(option => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </select>
  ),
  editableProperties: {
    options: { label: "Options", control: "options" },
    defaultValue: { label: "Default option value", control: "text" },
  },
  getDefaultValue: config => config.defaultValue ?? null,
  validate: (value, config) => value === null || config.options.some(option => option.value === value)
    ? undefined : "Choose an available option.",
})

const checkbox = defineField({
  label: "Checkbox",
  configSchema: z.strictObject({ defaultValue: z.boolean().optional() }),
  component: props => (
    <input {...inputAttributes(props)} type="checkbox" checked={props.value === true}
      onChange={event => props.onChange(event.currentTarget.checked)} />
  ),
  editableProperties: { defaultValue: { label: "Checked by default", control: "checkbox" } },
  getDefaultValue: config => config.defaultValue ?? false,
  validate: value => typeof value === "boolean" ? undefined : "Choose whether to check this box.",
})

const date = defineField({
  label: "Date",
  configSchema: z.strictObject({ defaultValue: calendarDate.optional() }),
  component: props => (
    <input {...inputAttributes(props)} type="date" value={typeof props.value === "string" ? props.value : ""}
      onInput={event => {
        const input = event.currentTarget
        props.onChange(input.validity.badInput ? "" : input.value || null)
      }} />
  ),
  editableProperties: { defaultValue: { label: "Default date", control: "date" } },
  getDefaultValue: config => config.defaultValue ?? null,
  validate: value => value === null || calendarDate.safeParse(value).success
    ? undefined : "Enter a valid date.",
})

export const builtInFields = createFieldRegistry({ text, email, number, select, checkbox, date })
