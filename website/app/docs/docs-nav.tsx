"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { BookOpen } from "lucide-react"
import { topics, topicHref } from "./topics"

export function DocsNav() {
  const path = usePathname().replace(/\/$/, "")

  return (
    <nav className="handbook-nav" aria-label="Documentation sections">
      <div className="handbook-nav__title"><BookOpen size={16} aria-hidden="true" /> Documentation</div>
      <div className="docs-nav-links">
        {topics.map(topic => {
          const href = topicHref(topic.slug)
          const active = path === href.replace(/\/$/, "")
          return <Link key={topic.slug} href={href} aria-current={active ? "page" : undefined}>{topic.title}</Link>
        })}
      </div>
    </nav>
  )
}
