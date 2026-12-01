import type { Metadata } from "next"
import { Playground } from "./playground"

export const metadata: Metadata = {
  title: "Playground",
  description: "Build, preview, submit, export, and reimport a Form Studio Kit form.",
}

export default function PlaygroundPage() {
  return (
    <div className="site-shell inner-page playground-page">
      <header className="page-heading">
        <h1>Form playground</h1>
        <p>Build a form, answer it in the live preview, then export the schema for your React app.</p>
      </header>
      <Playground />
    </div>
  )
}
