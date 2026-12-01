import type { Metadata } from "next"
import Link from "next/link"
import { Braces, LayoutTemplate, PanelTop } from "lucide-react"
import { CodeBlock } from "../../components/code-block"
import { SyntaxCode } from "../../components/syntax-code"
import { DocPage } from "./doc-page"
import { editorCode } from "./examples"

export const metadata: Metadata = {
  title: "Documentation",
  description: "Install Form Studio Kit and build your first form with the visual editor.",
}

const headings = [
  { id: "install", label: "Install the SDK" },
  { id: "embed", label: "Embed the editor" },
  { id: "next-steps", label: "Where to go next" },
]

export default function DocsPage() {
  return (
    <DocPage slug="" headings={headings}>
      <section id="install">
        <h2>Install the SDK</h2>
        <p>Add Form Studio Kit to a React 18 or 19 app that uses ES modules.</p>
        <CodeBlock code="npm install form-studio-kit" label="Terminal" />
      </section>
      <section id="embed">
        <h2>Embed the editor</h2>
        <p>Start with an empty form. When someone adds or edits a field, <code>onChange</code> gives your app the updated document to save.</p>
        <SyntaxCode code={editorCode} label="Editor.tsx" />
        <Link className="button button--secondary" href="/playground/">Try the editor in the playground</Link>
      </section>
      <section id="next-steps">
        <h2>Where to go next</h2>
        <div className="handbook-links">
          <Link href="/docs/editor/"><LayoutTemplate size={20} aria-hidden="true" /><span><strong>Build a form</strong><small>Fields, sections, visibility rules, and history.</small></span></Link>
          <Link href="/docs/renderer/"><PanelTop size={20} aria-hidden="true" /><span><strong>Render and submit</strong><small>Load a saved schema and handle its answers.</small></span></Link>
          <Link href="/docs/documents/"><Braces size={20} aria-hidden="true" /><span><strong>Save and migrate JSON</strong><small>Round-trip schemas and upgrade older files.</small></span></Link>
        </div>
      </section>
    </DocPage>
  )
}
