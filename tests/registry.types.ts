import { Component, createElement } from "react"
import { z } from "zod"
import { createFieldRegistry, defineField, exportFormDocument, importFormDocument, parseFormDocument } from "react-studio-kit"
import type { FieldComponentProps } from "react-studio-kit"
import { FormEditor } from "react-studio-kit/editor"
import { FormRenderer } from "react-studio-kit/renderer"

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
declare const json: string
const results = [parseFormDocument(input, registry), importFormDocument(json, registry)]

for (const result of results) {
  if (!result.success) continue
  exportFormDocument(result.document)
  createElement(FormEditor, { document: result.document, registry, onChange: () => {} })
  createElement(FormRenderer, { document: result.document, registry, onSubmit: () => {} })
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
