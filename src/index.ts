export { FORM_SCHEMA_VERSION, createId, exportFormDocument, importFormDocument, parseFormDocument } from "./document.js"
export type {
  ComparisonRule,
  DocumentImportResult,
  DocumentIssue,
  DocumentParseResult,
  FormDocument,
  FormField,
  FormSection,
  VisibilityRule,
} from "./document.js"
export { createFieldRegistry, defineField } from "./registry.js"
export type {
  EditableProperties,
  FieldComponentProps,
  FieldDefinition,
  FieldRegistry,
  FieldValue,
  JsonObject,
  JsonValue,
} from "./registry.js"
