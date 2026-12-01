import type { Metadata } from "next"
import Link from "next/link"
import { Playground } from "./playground"

export const metadata: Metadata = {
  title: "Playground",
  description: "Build, preview, submit, export, and reimport a Form Studio Kit form.",
}

export default function PlaygroundPage() {
  return (
    <div className="site-shell inner-page playground-page">
      <header className="page-heading playground-heading">
        <div>
          <h1>Form playground</h1>
          <p>Build a form, test it in the standalone renderer, and inspect the JSON your app saves and receives.</p>
        </div>
        <div className="button-row">
          <Link className="fsk-button fsk-button--secondary" href="/docs/api/">API reference</Link>
          <Link className="fsk-button fsk-button--secondary" href="/docs/controls/">Try the UI controls</Link>
        </div>
      </header>
      <Playground />
    </div>
  )
}
