import type { Metadata } from "next"
import Link from "next/link"
import { Braces, CodeXml, Component, LayoutTemplate, PanelTop, Puzzle } from "lucide-react"
import { CodeBlock } from "../../components/code-block"
import { ExampleTabs } from "../../components/example-tabs"
import { SyntaxCode } from "../../components/syntax-code"
import { DocPage } from "./doc-page"
import type { DocSection } from "./doc-page"
import { editorCode, rendererCode } from "./examples"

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

const sections: DocSection[] = [
  {
    id: "install", label: "Install the SDK", content: (
      <>
        <p>Use matching React and React DOM versions (18 or 19) and a bundler that supports ES modules.</p>
        <CodeBlock code="npm install form-studio-kit" label="Terminal" />
      </>
    ),
  },
  {
    id: "embed", label: "Build and render a form", content: (
      <>
        <p>Use the editor to build the form, save the document as JSON, and use the standalone renderer wherever people fill it out.</p>
        <ExampleTabs label="SDK quickstart" items={[
          { title: "Editor", content: <SyntaxCode code={editorCode} label="Editor.tsx" /> },
          { title: "Renderer", content: <SyntaxCode code={rendererCode} label="SavedForm.tsx" /> },
        ]} />
        <div className="button-row docs-actions">
          <Link className="fsk-button fsk-button--primary" href="/playground/">Open playground</Link>
          <Link className="fsk-button fsk-button--secondary" href="/docs/api/">Browse all APIs</Link>
        </div>
      </>
    ),
  },
  {
    id: "next-steps", label: "Explore the documentation", content: (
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
