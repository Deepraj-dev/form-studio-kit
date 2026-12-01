import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { CodeBlock } from "../../../components/code-block"
import { repositoryUrl } from "../../../components/links"
import { SyntaxCode } from "../../../components/syntax-code"
import { DocPage } from "../doc-page"
import { api, customCode, editorCode, rendererCode, schemaCode } from "../examples"
import { topics } from "../topics"

const guides = {
  editor: {
    headings: [
      { id: "mount", label: "Mount the editor" },
      { id: "build", label: "Build an onboarding form" },
      { id: "history", label: "Keyboard editing" },
    ],
    content: (
      <>
        <section id="mount">
          <h2>Mount the editor</h2>
          <p>Supply the current <code>document</code> and store the next document from <code>onChange</code>. Import the stylesheet once in your app.</p>
          <SyntaxCode code={editorCode} label="Editor.tsx" />
        </section>
        <section id="build">
          <h2>Build an onboarding form</h2>
          <ol className="handbook-steps">
            <li>Add an email field and mark it required in Field properties.</li>
            <li>Add a select field for account type with Personal and Business options.</li>
            <li>Add a company field and set its visibility rule to show when the account type is Business.</li>
            <li>Submit the live preview with each account type to see how the payload changes.</li>
          </ol>
          <Link className="button button--secondary" href="/playground/">Open the onboarding example</Link>
        </section>
        <section id="history">
          <h2>Keyboard editing</h2>
          <p>Focus a reorder handle and press Space or Enter to pick up the field. Use Up and Down to move it, then press Space or Enter to place it. Escape cancels the move.</p>
          <p>Use the history controls or Ctrl/⌘+Z to undo. Ctrl/⌘+Shift+Z redoes an edit.</p>
        </section>
      </>
    ),
  },
  renderer: {
    headings: [
      { id: "load", label: "Load a saved form" },
      { id: "answers", label: "Handle submitted answers" },
    ],
    content: (
      <>
        <section id="load">
          <h2>Load a saved form</h2>
          <p>Import the JSON with the same registry used to create the form. Pass the validated document to <code>FormRenderer</code>.</p>
          <SyntaxCode code={rendererCode} label="SavedForm.tsx" />
        </section>
        <section id="answers">
          <h2>Handle submitted answers</h2>
          <p><code>onSubmit</code> receives an object keyed by each field’s <code>name</code>. For the onboarding example, a business submission can include <code>companyName</code>. Hidden fields are excluded from validation and the payload.</p>
          <SyntaxCode code={JSON.stringify({ accountType: "business", companyName: "Acme Studio" }, null, 2)} label="Example submission" lang="json" />
          <p>Send the payload to your API or handle it in the host app. The renderer displays client-side validation errors and focuses the first invalid control on submission.</p>
        </section>
      </>
    ),
  },
  documents: {
    headings: [
      { id: "schema", label: "Read the schema" },
      { id: "transfer", label: "Import and export" },
      { id: "migrations", label: "Migrate older documents" },
    ],
    content: (
      <>
        <section id="schema">
          <h2>Read the schema</h2>
          <p>Each field has a stable <code>id</code>, a registered <code>type</code>, a submission <code>name</code>, and validated <code>config</code>.</p>
          <SyntaxCode code={schemaCode} label="team-onboarding.json" lang="json" />
        </section>
        <section id="transfer">
          <h2>Import and export</h2>
          <p>Use <code>exportFormDocument</code> to serialize a validated document. Use <code>importFormDocument</code> for JSON text or <code>parseFormDocument</code> for a decoded object. A failed import returns issues with a path and message so your app can show the visitor what to fix.</p>
        </section>
        <section id="migrations">
          <h2>Migrate older documents</h2>
          <p>The v0 importer renames field <code>key</code> and <code>props</code> to <code>name</code> and <code>config</code>, preserves IDs, and returns <code>migratedFrom: 0</code> on success.</p>
          <div className="button-row">
            <Link className="button button--secondary" href="/playground/">Try the legacy example</Link>
            <a href={`${repositoryUrl}/blob/main/tests/fixtures/legacy-onboarding-v0.json`}>View legacy JSON</a>
          </div>
        </section>
      </>
    ),
  },
  "custom-fields": {
    headings: [
      { id: "register", label: "Register a component" },
      { id: "props", label: "Connect field behavior" },
    ],
    content: (
      <>
        <section id="register">
          <h2>Register a component</h2>
          <p>Install Zod 4 to define the field configuration. A registry entry supplies a component, a schema, and the initial configuration used when it is added from the palette.</p>
          <CodeBlock code="npm install zod@^4" label="Terminal" />
          <SyntaxCode code={customCode} label="rating-field.tsx" />
        </section>
        <section id="props">
          <h2>Connect field behavior</h2>
          <p>Use <code>value</code> and <code>onChange</code> to connect the input. Forward <code>inputId</code>, <code>required</code>, <code>invalid</code>, and <code>errorId</code> so the renderer can label the input and link its errors.</p>
          <p>Pass the same registry to the editor, renderer, and importer. The registry key becomes the saved field type.</p>
        </section>
      </>
    ),
  },
  api: {
    headings: [
      { id: "api-editor", label: "Editor" },
      { id: "api-renderer", label: "Renderer" },
      { id: "api-root", label: "Core APIs" },
    ],
    content: (
      <>
        {[["/editor", "api-editor"], ["/renderer", "api-renderer"], ["root", "api-root"]].map(([entry, id]) => (
          <section id={id} key={entry}>
            <h2><code>{entry === "root" ? "form-studio-kit" : `form-studio-kit${entry}`}</code></h2>
            <dl className="handbook-api">
              {api.filter(item => item.entry === entry).map(item => (
                <div key={item.name}>
                  <dt><code>{item.name}</code></dt>
                  <dd>{item.description}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </>
    ),
  },
}

export const dynamicParams = false

export function generateStaticParams() {
  return topics.filter(topic => topic.slug).map(topic => ({ topic: topic.slug }))
}

type PageProps = { params: Promise<{ topic: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { topic } = await params
  const match = topics.find(item => item.slug === topic)
  return { title: match?.title, description: match?.summary }
}

export default async function TopicPage({ params }: PageProps) {
  const { topic } = await params
  if (!Object.hasOwn(guides, topic)) notFound()

  const guide = guides[topic as keyof typeof guides]
  return <DocPage slug={topic} headings={guide.headings}>{guide.content}</DocPage>
}
