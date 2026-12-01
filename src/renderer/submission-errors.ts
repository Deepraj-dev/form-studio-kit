import type { ResolvedField } from "./submission.js"

export interface FormSubmissionErrors {
  formError?: string
  fieldErrors?: Readonly<Record<string, string | undefined>>
}

export interface FormSubmitContext {
  signal: AbortSignal
}

export interface FieldError {
  id: string
  name: string
  message: string
}

function textError(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

export function resolveSubmissionErrors(result: unknown, submitted: readonly ResolvedField[]) {
  const fields: FieldError[] = []
  if (!result || typeof result !== "object") return { fields, message: undefined }

  const { formError, fieldErrors } = result as FormSubmissionErrors
  const errors = fieldErrors && typeof fieldErrors === "object" && !Array.isArray(fieldErrors) ? fieldErrors : {}
  for (const { field } of submitted) {
    const message = Object.hasOwn(errors, field.name) ? errors[field.name] : undefined
    if (textError(message)) fields.push({ id: field.id, name: field.name, message })
  }

  const message = textError(formError) ? formError
    : fields.length === 0 && Object.values(errors).some(textError)
      ? "The server rejected these answers. Review your submission and try again."
      : undefined
  return { fields, message }
}
