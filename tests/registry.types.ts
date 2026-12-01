import { Component, createElement } from "react"
import { z } from "zod"
import { createFieldRegistry, defineField, parseFormDocument } from "react-studio-kit"
import type { FieldComponentProps } from "react-studio-kit"

const rating = defineField({
  label: "Rating",
  configSchema: z.strictObject({ max: z.number(), hint: z.string().optional() }),
  component: ({ config, inputId }) => {
    config.max.toFixed()
    config.hint?.toUpperCase()
    // @ts-expect-error The schema provides a number.
    config.max.toUpperCase()
    return createElement("input", { id: inputId, max: config.max })
  },
  editableProperties: {
    hint: { label: "Hint", control: "text" },
    // @ts-expect-error A number must use the number control.
    max: { label: "Maximum", control: "text" },
  },
})

class Toggle extends Component<FieldComponentProps<{ initial: boolean }>> {
  render() {
    return createElement("input", { type: "checkbox", defaultChecked: this.props.config.initial })
  }
}

const toggle = defineField({
  label: "Toggle",
  configSchema: z.strictObject({ initial: z.boolean() }),
  component: Toggle,
})

const registry = createFieldRegistry({ rating, toggle })
declare const input: unknown
const result = parseFormDocument(input, registry)

if (result.success) {
  for (const field of result.document.fields) {
    if (field.type === "rating") {
      field.config.max.toFixed()
      // @ts-expect-error The rating config has no initial property.
      field.config.initial
    } else {
      const initial: boolean = field.config.initial
      void initial
    }
  }
}
