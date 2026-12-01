import { Checkbox, DateInput, Dropdown, Input, Textarea } from "../controls/index.js"
import { z } from "zod"
import { useId } from "react"
import { createFieldRegistry, defineField } from "../registry.js"
import type { FieldComponentProps, FieldValue, JsonObject } from "../registry.js"

function inputAttributes(props: FieldComponentProps<JsonObject>) {
  return {
    id: props.inputId,
    className: props.className,
    name: props.name,
    required: props.required,
    disabled: props.disabled,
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
    <Input {...inputAttributes(props)} type="text" placeholder={props.config.placeholder}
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
    <Input {...inputAttributes(props)} type="email" placeholder={props.config.placeholder}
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
    <Input {...inputAttributes(props)} type="number" step="any" min={props.config.min} max={props.config.max}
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

const textarea = defineField({
  label: "Textarea",
  configSchema: textConfig.extend({ rows: z.number().int().min(2).max(40).optional() }),
  component: props => (
    <Textarea {...inputAttributes(props)} placeholder={props.config.placeholder} rows={props.config.rows ?? 4}
      value={typeof props.value === "string" ? props.value : ""}
      onChange={event => props.onChange(event.currentTarget.value)} />
  ),
  editableProperties: {
    placeholder: { label: "Placeholder", control: "text" },
    defaultValue: { label: "Default value", control: "text" },
    rows: { label: "Rows", control: "number" },
  },
  getDefaultValue: config => config.defaultValue ?? "",
  validate: value => typeof value === "string" ? undefined : "Enter text.",
})

const choiceConfig = z.strictObject({
  options: z.array(z.strictObject({
    label: z.string().trim().min(1),
    value: z.string().refine(value => value.trim().length > 0, "Expected a non-blank option value"),
  })).min(1),
})

const initialChoices = {
  options: [
    { label: "Option 1", value: "option-1" },
    { label: "Option 2", value: "option-2" },
  ],
}

const uniqueOptions = ({ options }: z.infer<typeof choiceConfig>) =>
  new Set(options.map(option => option.value)).size === options.length

const singleChoiceConfig = choiceConfig.extend({ defaultValue: z.string().optional() })
  .refine(uniqueOptions, { path: ["options"], message: "Option values must be unique" })
  .refine(({ options, defaultValue }) => defaultValue === undefined || options.some(option => option.value === defaultValue), {
    path: ["defaultValue"], message: "Default value must match an option",
  })

const select = defineField({
  label: "Select",
  initialConfig: initialChoices,
  configSchema: singleChoiceConfig,
  component: props => (
    <Dropdown {...inputAttributes(props)} menuClassName={props.popupClassName} value={typeof props.value === "string" ? props.value : ""}
      options={[{ value: "", label: "Choose an option" }, ...props.config.options]}
      onValueChange={value => props.onChange(value || null)} />
  ),
  editableProperties: {
    options: { label: "Options", control: "options" },
    defaultValue: { label: "Default option value", control: "text" },
  },
  getDefaultValue: config => config.defaultValue ?? null,
  validate: (value, config) => value === null || config.options.some(option => option.value === value)
    ? undefined : "Choose an available option.",
})

function ChoiceGroup(props: FieldComponentProps<z.infer<typeof choiceConfig>> & { multiple?: boolean }) {
  const groupId = useId()
  const checkedValues = Array.isArray(props.value) ? props.value : []
  return (
    <div role={props.multiple ? "group" : "radiogroup"} className="fsk-choice-group" aria-labelledby={props.labelId}
      aria-required={props.multiple ? undefined : props.required || undefined}
      aria-describedby={props.errorId} aria-invalid={props.invalid || undefined}>
      {props.config.options.map((option, index) => {
        const id = index === 0 ? props.inputId : `${groupId}-option-${index}`
        const InputControl = props.multiple ? Checkbox : Input
        return (
          <label key={option.value} htmlFor={id}>
            <InputControl id={id} name={props.name} type={props.multiple ? "checkbox" : "radio"} className={props.className}
              value={option.value} disabled={props.disabled} aria-describedby={props.errorId}
              checked={props.multiple ? checkedValues.includes(option.value) : props.value === option.value}
              onChange={event => {
                if (!props.multiple) {
                  if (event.currentTarget.checked) props.onChange(option.value)
                  return
                }
                const selected = new Set(checkedValues)
                if (event.currentTarget.checked) selected.add(option.value)
                else selected.delete(option.value)
                props.onChange(props.config.options.map(item => item.value).filter(value => selected.has(value)))
              }} />
            {option.label}
          </label>
        )
      })}
    </div>
  )
}

const radio = defineField({
  label: "Radio group",
  initialConfig: initialChoices,
  configSchema: singleChoiceConfig,
  inputGroup: true,
  component: ChoiceGroup,
  editableProperties: {
    options: { label: "Options", control: "options" },
    defaultValue: { label: "Default option value", control: "text" },
  },
  getDefaultValue: config => config.defaultValue ?? null,
  validate: (value, config) => value === null || config.options.some(option => option.value === value)
    ? undefined : "Choose an available option.",
})

function validSelections(options: z.infer<typeof choiceConfig>["options"], values: readonly unknown[]) {
  const available = new Set(options.map(option => option.value))
  return new Set(values).size === values.length && Array.from(values).every(value => typeof value === "string" && available.has(value))
}

const multiSelect = defineField({
  label: "Multi-select",
  initialConfig: initialChoices,
  configSchema: choiceConfig.extend({ defaultValue: z.array(z.string()).optional() })
    .refine(uniqueOptions, { path: ["options"], message: "Option values must be unique" })
    .refine(({ options, defaultValue }) => !defaultValue || validSelections(options, defaultValue), {
      path: ["defaultValue"], message: "Default selections must be unique available options",
    }),
  inputGroup: true,
  component: props => <ChoiceGroup {...props} multiple />,
  editableProperties: {
    options: { label: "Options", control: "options" },
    defaultValue: { label: "Default selections", control: "selections" },
  },
  getDefaultValue: config => config.defaultValue ?? [],
  validate: (value, config) => Array.isArray(value) && validSelections(config.options, value)
    ? undefined : "Choose available options.",
})

const checkbox = defineField({
  label: "Checkbox",
  configSchema: z.strictObject({ defaultValue: z.boolean().optional() }),
  component: props => (
    <Checkbox {...inputAttributes(props)} checked={props.value === true}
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
    <DateInput {...inputAttributes(props)} calendarClassName={props.popupClassName} value={typeof props.value === "string" ? props.value : ""}
      onValueChange={value => props.onChange(value || null)} />
  ),
  editableProperties: { defaultValue: { label: "Default date", control: "date" } },
  getDefaultValue: config => config.defaultValue ?? null,
  validate: value => value === null || calendarDate.safeParse(value).success
    ? undefined : "Enter a valid date.",
})

export const builtInFields = createFieldRegistry({ text, email, number, select, checkbox, date, textarea, radio, multiSelect })
