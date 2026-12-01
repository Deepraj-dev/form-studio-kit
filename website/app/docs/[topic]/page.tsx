import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { CodeBlock } from "../../../components/code-block"
import { repositoryUrl } from "../../../components/links"
import { SyntaxCode } from "../../../components/syntax-code"
import { DocPage } from "../doc-page"
import { customCode, documentCode, editorCode, rendererCode, schemaCode } from "../examples"
import type { DocSection } from "../doc-page"
import { apiSections } from "../api-reference"
import { controlsSections } from "../controls-guide"
import { topics } from "../topics"

const guides: Record<string, readonly DocSection[]> = {
  editor: [
    { id: "mount", label: "Mount the editor",
      content: (
        <>
          <p>Supply the current <code>document</code> and store the next document from <code>onChange</code>. Import the stylesheet once in your app.</p>
          <SyntaxCode code={editorCode} label="Editor.tsx" />
        </>
      ),
    },
    { id: "build", label: "Build an onboarding form",
      content: (
        <>
          <ol className="handbook-steps">
            <li>Add an email field and mark it required in Field properties.</li>
            <li>Add a select field for account type with Personal and Business options.</li>
            <li>Add a company field and set its visibility rule to show when the account type is Business.</li>
            <li>Select Test form in the playground. Submit once per account type and compare the payloads in Submitted values.</li>
          </ol>
          <Link className="fsk-button fsk-button--secondary" href="/playground/">Open the onboarding example</Link>
        </>
      ),
    },
    { id: "more-fields-and-rules", label: "Choice fields and comparisons",
      content: (
        <>
          <p>The palette includes Textarea, Radio group, and Multi-select. Edit the options and defaults in Field properties. Multi-select answers are arrays of option values. A visibility rule can check whether the array includes a particular option.</p>
          <p>Under <strong>Compare answers</strong>, choose another field and use <strong>Must match</strong> for rules like confirming an email address. For date or number fields, compare with a field of the same kind to require a later date or greater number. Add an optional error message for the person filling out the form.</p>
        </>
      ),
    },
    { id: "pointer-reordering", label: "Drag fields to reorder",
      content: (
        <>
          <p>Grab a field by its reorder handle. The preview follows the grab point, and the insertion line shows where the field will land. Drop above or below a field, in the gap between sections, or in an empty section.</p>
          <p>The canvas scrolls near the edge of a scrollable area. After a drop, affected rows settle into place and focus returns to the moved field’s handle. The drop animation respects your reduced-motion setting.</p>
        </>
      ),
    },
    { id: "history", label: "Keyboard editing",
      content: (
        <>
          <p>Focus a reorder handle and press Space or Enter to pick up the field. Use Up and Down to move it, then press Space or Enter to place it. Escape cancels the move.</p>
          <p>Use the history controls or Ctrl/⌘+Z to undo. Ctrl/⌘+Shift+Z redoes an edit.</p>
        </>
      ),
    },
  ],
  renderer: [
    { id: "load", label: "Load a saved form",
      content: (
        <>
          <p>Import the JSON with the same registry used to create the form. Pass the validated document to <code>FormRenderer</code>.</p>
          <SyntaxCode code={rendererCode} label="SavedForm.tsx" />
        </>
      ),
    },
    { id: "answers", label: "Handle submitted answers",
      content: (
        <>
          <p><code>onSubmit</code> receives an object keyed by each field’s <code>name</code>. For the onboarding example, a business submission can include <code>companyName</code>. Hidden fields are excluded from validation and the payload.</p>
          <SyntaxCode code={JSON.stringify({ accountType: "business", companyName: "Acme Studio" }, null, 2)} label="Example submission" lang="json" />
          <p>Send the payload to your API or handle it in the host app. The renderer displays client-side validation errors and focuses the first invalid control on submission.</p>
        </>
      ),
    },
    { id: "drafts", label: "Prefill and restore drafts",
      content: (
        <>
          <p>Pass a draft through <code>initialValues</code>, keyed by each field’s submission name. Missing entries use field defaults. The renderer reads initial answers on mount, and a reset uses the current initial values. Use a React key to replace the active draft while keeping the same form document.</p>
          <p><code>onValuesChange</code> sends a draft snapshot after edits or a reset. Save it using your app’s storage. It includes answers to temporarily hidden fields so users can recover them later. The submit handler receives visible answers only.</p>
          <SyntaxCode code={`<FormRenderer
  key={draftRevision}
  document={document}
  initialValues={savedDraft}
  onValuesChange={saveDraft}
  resetLabel="Reset answers"
  onSubmit={submitApplication}
/>`} label="ResumeApplication.tsx" />
        </>
      ),
    },
    { id: "steps", label: "Turn sections into steps",
      content: <p>Set <code>layout="steps"</code> to render unsectioned fields first and then each nonempty visible section. <strong>Next</strong> validates the current step. Final submission validates all visible answers and returns the user to an earlier step when it contains an error.</p>,
    },
    { id: "async", label: "Handle async submission",
      content: (
        <>
          <p>Return a promise from <code>onSubmit</code> to show a pending state and prevent duplicate submissions. Return <code>fieldErrors</code> keyed by submission name, or <code>formError</code> for a general message. A rejected promise keeps the answers and offers a retry.</p>
          <p>Declare <code>(values, context)</code> if your handler needs <code>context.signal</code>. Route changes that unmount the form and resets abort that signal and discard late results.</p>
          <SyntaxCode code={`<FormRenderer
  document={document}
  layout="steps"
  onSubmit={async (values, { signal }) => {
    const response = await fetch("/api/applications", {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    })
    if (response.status === 422) return await response.json()
    if (!response.ok) return { formError: "Could not save your application." }
  }}
/>`} label="SubmitApplication.tsx" />
        </>
      ),
    },
  ],
  documents: [
    { id: "schema", label: "Read the schema",
      content: (
        <>
          <p>Each field has a stable <code>id</code>, a registered <code>type</code>, a submission <code>name</code>, and validated <code>config</code>.</p>
          <SyntaxCode code={schemaCode} label="team-onboarding.json" lang="json" />
        </>
      ),
    },
    { id: "transfer", label: "Import and export",
      content: (
        <>
          <p>Use <code>exportFormDocument</code> to serialize a validated document. Use <code>importFormDocument</code> for JSON text or <code>parseFormDocument</code> for a decoded object. A failed import returns issues with a path and message so your app can show the visitor what to fix.</p>
          <SyntaxCode code={documentCode} label="documents.ts" />
        </>
      ),
    },
    { id: "migrations", label: "Migrate older documents",
      content: (
        <>
          <p>The v0 importer renames field <code>key</code> and <code>props</code> to <code>name</code> and <code>config</code>, preserves IDs, and returns <code>migratedFrom: 0</code> on success.</p>
          <div className="button-row">
            <Link className="fsk-button fsk-button--secondary" href="/playground/">Try the legacy example</Link>
            <a href={`${repositoryUrl}/blob/main/tests/fixtures/legacy-onboarding-v0.json`}>View legacy JSON</a>
          </div>
        </>
      ),
    },
  ],
  "custom-fields": [
    { id: "register", label: "Register a component",
      content: (
        <>
          <p>Install Zod 4 to define the field configuration. A registry entry supplies a component, a schema, and the initial configuration used when it is added from the palette.</p>
          <CodeBlock code="npm install zod@^4" label="Terminal" />
          <SyntaxCode code={customCode} label="rating-field.tsx" />
        </>
      ),
    },
    { id: "props", label: "Connect field behavior",
      content: (
        <>
          <p>Use <code>value</code> and <code>onChange</code> to connect the input. Forward <code>inputId</code>, <code>required</code>, <code>invalid</code>, and <code>errorId</code> so the renderer can label the input and link its errors.</p>
          <p>Forward <code>className</code> to your focusable control. If the field has a popup, pass <code>popupClassName</code> to that popup. See the <Link href="/docs/controls/#class-slots">CSS class slots</Link>.</p>
          <p>Pass the same registry to the editor, renderer, and importer. The registry key becomes the saved field type.</p>
        </>
      ),
    },
  ],
  controls: controlsSections,
  api: apiSections,
  changelog: [
    {
      id: "version-0-3-0", label: "Version 0.3.0",
      content: <ul className="release-list">
        <li><Link href="/docs/renderer/#drafts">Prefill, save, and restore answer drafts</Link>.</li>
        <li><Link href="/docs/renderer/#async">Async submission with server field errors</Link> and <Link href="/docs/renderer/#steps">optional step navigation</Link>.</li>
        <li><Link href="/docs/editor/#more-fields-and-rules">Textarea, radio groups, multi-select, and comparisons between answers</Link>.</li>
      </ul>,
    },
    {
      id: "version-0-2-0", label: "Version 0.2.0",
      content: (
        <ul className="release-list">
          <li><strong>Custom styling.</strong> Apply your own classes to the editor, renderer, inputs, and popups. <Link href="/docs/controls/#class-slots">View the class slots</Link>.</li>
          <li><strong>Drag and drop.</strong> Fields keep their grab point while moving, accept drops between sections, and animate into place when motion is enabled. <Link href="/docs/editor/#pointer-reordering">Read the reordering guide</Link>.</li>
          <li><strong>Playground.</strong> Test a form in a wide or phone-sized preview, try custom styles, and inspect answers or the saved JSON. <Link href="/playground/">Open playground</Link>.</li>
        </ul>
      ),
    },
  ],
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

  return <DocPage slug={topic} sections={guides[topic]} />
}
