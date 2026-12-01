import Link from "next/link"
import { ArrowLeft, ArrowRight } from "lucide-react"
import type { ReactNode } from "react"
import { topics, topicHref } from "./topics"
import { DocsOutline } from "./docs-outline"

export interface DocSection {
  id: string
  label: string
  content: ReactNode
}

export function DocPage({ slug, sections }: { slug: string; sections: readonly DocSection[] }) {
  const index = topics.findIndex(topic => topic.slug === slug)
  const topic = topics[index]
  const previous = topics[index - 1]
  const next = topics[index + 1]
  const links = sections.map(({ id, label }) => ({ id, label }))

  return (
    <>
      <article className="handbook-content">
        <header className="handbook-title">
          {slug && <Link href="/docs/">Documentation</Link>}
          <h1>{topic.title}</h1>
          <p>{topic.summary}</p>
        </header>
        <details className="handbook-mobile-outline">
          <summary>On this page</summary>
          <DocsOutline sections={links} />
        </details>
        {sections.map(({ id, label, content }) => (
          <section id={id} key={id} aria-labelledby={`${id}-heading`}>
            <h2 id={`${id}-heading`}>{label}</h2>
            {content}
          </section>
        ))}
        <nav className="handbook-pagination" aria-label="Adjacent documentation pages">
          {previous && <Link href={topicHref(previous.slug)}><ArrowLeft size={17} aria-hidden="true" /><span><small>Previous</small>{previous.title}</span></Link>}
          {next && <Link href={topicHref(next.slug)}><span><small>Next</small>{next.title}</span><ArrowRight size={17} aria-hidden="true" /></Link>}
        </nav>
      </article>
      <aside className="handbook-outline">
        <h2>On this page</h2>
        <DocsOutline sections={links} />
      </aside>
    </>
  )
}
