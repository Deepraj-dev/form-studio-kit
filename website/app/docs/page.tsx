import type { Metadata } from "next"
import Link from "next/link"
import { Braces, CodeXml, Component, LayoutTemplate, PanelTop, Puzzle } from "lucide-react"
import { CodeBlock } from "../../components/code-block"
import { SyntaxCode } from "../../components/syntax-code"
import { DocPage } from "./doc-page"
import type { DocSection } from "./doc-page"


export const metadata: Metadata = {
  title: "Documentation",
  description: "Install Form Studio Kit and build your first form with the visual editor.",
}

const destinations = [
  { href: "/docs/editor/", icon: LayoutTemplate, title: "Embed the editor", description: "Fields, sections, visibility rules, and history." },
  { href: "/docs/renderer/", icon: PanelTop, title: "Render a saved form", description: "Validate answers and handle submission." },
  { href: "/docs/documents/", icon: Braces, title: "Save and migrate JSON", description: "Validate documents and upgrade older schemas." },
  { href: "/docs/custom-fields/", icon: Puzzle, title: "Register custom fields", description: "Give React components typed, editable configuration." },
  { href: "/docs/controls/", icon: Component, title: "Try the UI controls", description: "Interact with the button, inputs, dropdown, and calendar." },
  { href: "/docs/api/", icon: CodeXml, title: "API reference", description: "Find every public export and its import path." },
]

const editorExample = `"use client"

import { useState } from "react"
import { exportFormDocument } from "form-studio-kit"
import { createFormDocument, FormEditor } from "form-studio-kit/editor"
import "form-studio-kit/editor/styles.css"

export function IntakeEditor({ save }: { save: (json: string) => void }) {
  const [document, setDocument] = useState(() =>
    createFormDocument("Customer intake")
  )

  return (
    <>
      <FormEditor document={document} onChange={setDocument} />
      <button type="button" onClick={() => save(exportFormDocument(document))}>
        Save form
      </button>
    </>
  )
}`

const rendererExample = `"use client"

import { importFormDocument } from "form-studio-kit"
import { FormRenderer, builtInFields } from "form-studio-kit/renderer"
import type { SubmittedValues } from "form-studio-kit/renderer"
import "form-studio-kit/renderer/styles.css"

export function IntakeForm({ json, onSubmit }: {
  json: string
  onSubmit: (values: SubmittedValues) => void
}) {
  const result = importFormDocument(json, builtInFields)
  if (!result.success) {
    return <p role="alert">{result.issues.map(issue => issue.message).join("; ")}</p>
  }

  return <FormRenderer document={result.document} onSubmit={onSubmit} />
}`

const sections: DocSection[] = [
  {
    id: "install", label: "Install the SDK", content: (
      <>
        <p>Use matching React and React DOM versions (18 or 19) and a bundler that supports ES modules. The SDK works in JavaScript and includes TypeScript declarations.</p>
        <CodeBlock code="npm install form-studio-kit" label="Terminal" />
        <p>In Next.js App Router, use a client component for the editor or renderer and define event handlers in the client component tree. Import the stylesheet shown in the example.</p>
      </>
    ),
  },
  {
    id: "embed", label: "Build and save a form", content: (
      <>
        <p>Mount the editor with an empty document. Add an Email field in the palette, mark it required, and click <strong>Save form</strong>. The <code>save</code> callback receives the JSON string your app can store.</p>
        <SyntaxCode code={editorExample} label="IntakeEditor.tsx" />
      </>
    ),
  },
  {
    id: "render", label: "Render the saved form", content: (
      <>
        <p>Pass the saved JSON to the renderer. The SDK validates the document on import and delivers answers to your own <code>onSubmit</code> callback.</p>
        <SyntaxCode code={rendererExample} label="IntakeForm.tsx" />
        <div className="button-row docs-actions">
          <Link className="fsk-button fsk-button--primary" href="/playground/">Open playground</Link>
          <Link className="fsk-button fsk-button--secondary" href="/docs/api/">Browse all APIs</Link>
        </div>
      </>
    ),
  },
  {
    id: "next-steps", label: "Explore the docs", content: (
      <div className="docs-guide-grid">
        {destinations.map(({ href, icon: Icon, title, description }) => (
          <Link key={href} href={href} className="docs-entry-card">
            <Icon size={20} aria-hidden="true" />
            <strong>{title}</strong>
            <span>{description}</span>
          </Link>
        ))}
      </div>
    ),
  },
]

export default function DocsPage() {
  return <DocPage slug="" sections={sections} />
}
