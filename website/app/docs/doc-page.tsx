import Link from "next/link"
import { ArrowLeft, ArrowRight } from "lucide-react"
import type { ReactNode } from "react"
import { topics, topicHref } from "./topics"

export function DocPage({ slug, headings, children }: {
  slug: string
  headings: readonly { id: string; label: string }[]
  children: ReactNode
}) {
  const index = topics.findIndex(topic => topic.slug === slug)
  const topic = topics[index]
  const previous = topics[index - 1]
  const next = topics[index + 1]

  return (
    <>
      <article className="handbook-content">
        <header className="handbook-title">
          <Link href="/docs/">Docs</Link>{slug && <span aria-hidden="true"> / </span>}
          {slug && <span>{topic.title}</span>}
          <h1>{topic.title}</h1>
          <p>{topic.summary}</p>
        </header>
        {children}
        <nav className="handbook-pagination" aria-label="Adjacent documentation pages">
          {previous && <Link href={topicHref(previous.slug)}><ArrowLeft size={17} aria-hidden="true" /><span><small>Previous</small>{previous.title}</span></Link>}
          {next && <Link href={topicHref(next.slug)}><span><small>Next</small>{next.title}</span><ArrowRight size={17} aria-hidden="true" /></Link>}
        </nav>
      </article>
      <aside className="handbook-outline">
        <nav aria-label="On this page">
          <h2>On this page</h2>
          {headings.map(heading => <a key={heading.id} href={`#${heading.id}`}>{heading.label}</a>)}
        </nav>
      </aside>
    </>
  )
}
