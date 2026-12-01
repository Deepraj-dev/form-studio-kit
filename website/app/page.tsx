import Link from "next/link"
import { Braces, PanelTop, SlidersHorizontal } from "lucide-react"
import { CodeBlock } from "../components/code-block"
import { Entrance } from "../components/motion"
import { HeroPreview } from "../components/hero-preview"
import { ExampleTabs } from "../components/example-tabs"
import { SyntaxCode } from "../components/syntax-code"

const features = [
  { icon: SlidersHorizontal, title: "Edit the form visually", description: "Add built-in or custom fields, group them into sections, reorder them with the keyboard, and undo edits." },
  { icon: Braces, title: "Save the document as JSON", description: "Store a versioned form definition. Reopen it for editing, validate it against your registry, or import an older format." },
  { icon: PanelTop, title: "Render it in your app", description: "Load the saved document with the standalone renderer. Receive validated answers in your own submission handler." },
]

const ruleExample = `{
  "id": "company-name",
  "type": "text",
  "name": "companyName",
  "label": "Company name",
  "required": true,
  "config": {},
  "showWhen": {
    "fieldId": "account",
    "operator": "equals",
    "value": "business"
  }
}`

const submissionExample = `{
  "accountType": "business",
  "companyName": "Acme Studio"
}`

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="site-shell hero__layout">
          <Entrance className="hero__copy">
            <h1>Add a form builder to your <span>React app.</span></h1>
            <p>Give users a visual form editor with conditional fields and live previews. Save the form as JSON, then render it and handle submissions in your app.</p>
            <div className="button-row">
              <Link className="fsk-button fsk-button--primary" href="/playground/">Open playground</Link>
              <Link className="fsk-button fsk-button--secondary" href="/docs/">Read the docs</Link>
            </div>
            <CodeBlock code="npm install form-studio-kit" compact />
          </Entrance>
          <Entrance className="hero__visual"><HeroPreview /></Entrance>
        </div>
      </section>
      <section className="example-section">
        <div className="site-shell example-layout">
          <div className="example-copy">
            <h2>Try a business onboarding flow</h2>
            <p>Ask everyone for an account type. When someone chooses <strong>Business</strong>, show a required company field. For <strong>Personal</strong>, the company field stays out of validation and the submitted data.</p>
            <ul className="example-checklist">
              <li>Group fields into sections and reorder them by mouse or keyboard.</li>
              <li>Keep answers separate from the versioned form document.</li>
              <li>Register custom React fields with Zod-validated configuration.</li>
            </ul>
            <Link className="fsk-button fsk-button--primary" href="/playground/">Try the onboarding form</Link>
          </div>
          <ExampleTabs label="Onboarding code examples" items={[
            { title: "Saved field", content: <SyntaxCode code={ruleExample} label="Form document · field definition" lang="json" /> },
            { title: "Submitted answers", content: <SyntaxCode code={submissionExample} label="Submission payload" lang="json" /> },
          ]} />
        </div>
      </section>
      <section className="site-shell feature-section" aria-labelledby="feature-title">
        <h2 id="feature-title">From canvas to submission</h2>
        <div className="feature-grid">
          {features.map(({ icon: Icon, title, description }) => (
            <article className="feature" key={title}>
              <span className="feature__icon"><Icon size={22} aria-hidden="true" /></span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  )
}
