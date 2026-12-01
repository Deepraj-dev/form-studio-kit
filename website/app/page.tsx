import Link from "next/link"
import { Braces, PanelTop, SlidersHorizontal } from "lucide-react"
import { CodeBlock } from "../components/code-block"
import { HeroPreview } from "../components/hero-preview"
import { ExampleTabs } from "../components/example-tabs"
import { SyntaxCode } from "../components/syntax-code"

const workflow = [
  { icon: SlidersHorizontal, title: "Build in the editor", description: "Add built-in or custom fields, group them into sections, and reorder them by mouse or keyboard.", href: "/docs/editor/", link: "Editor guide" },
  { icon: Braces, title: "Save the form as JSON", description: "Store a versioned form document. Validate imports against your registry and migrate older schemas.", href: "/docs/documents/", link: "Schema guide" },
  { icon: PanelTop, title: "Render and receive answers", description: "Use the standalone renderer in your app. Its submit callback gives you the validated answers.", href: "/docs/renderer/", link: "Renderer guide" },
]

const ruleExample = `{
  "type": "text",
  "name": "companyName",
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
          <div className="hero__copy">
            <p className="product-label">React · TypeScript SDK</p>
            <h1>Build forms visually. <span>Ship them in React.</span></h1>
            <p className="hero__description">Embed a form editor in your app, save each form as JSON, and render it wherever people need to fill it out.</p>
            <div className="button-row">
              <Link className="fsk-button fsk-button--primary hero__action" href="/playground/">Open playground</Link>
              <Link className="fsk-button fsk-button--secondary hero__secondary" href="/docs/">Read the docs</Link>
            </div>
            <CodeBlock code="npm install form-studio-kit" compact />
          </div>
          <div className="hero__visual"><HeroPreview /></div>
        </div>
      </section>

      <section className="site-shell feature-section" aria-labelledby="feature-title">
        <div className="section-heading">
          <h2 id="feature-title">From canvas to submission</h2>
          <p>Use the editor for building forms and the standalone renderer for filling them out.</p>
        </div>
        <div className="feature-grid">
          {workflow.map(({ icon: Icon, title, description, href, link }) => (
            <article className="feature" key={title}>
              <span className="feature__icon"><Icon size={22} aria-hidden="true" /></span>
              <h3>{title}</h3>
              <p>{description}</p>
              <Link href={href}>{link}</Link>
            </article>
          ))}
        </div>
      </section>

      <section className="example-section">
        <div className="site-shell example-layout">
          <div className="example-copy">
            <h2>Show fields when they’re needed</h2>
            <p>Switch account type in the example above. <strong>Business</strong> reveals a required company field. <strong>Personal</strong> hides it and keeps it out of validation and the submitted answers.</p>
            <Link className="fsk-button fsk-button--secondary" href="/playground/">Try the onboarding form</Link>
          </div>
          <ExampleTabs label="Onboarding code examples" items={[
            { title: "Visibility rule", content: <SyntaxCode code={ruleExample} label="Field configuration excerpt" lang="json" /> },
            { title: "Submitted answers", content: <SyntaxCode code={submissionExample} label="Business submission payload" lang="json" /> },
          ]} />
        </div>
      </section>
    </>
  )
}
