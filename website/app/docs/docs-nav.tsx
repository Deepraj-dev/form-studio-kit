"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { BookOpen } from "lucide-react"
import { topics, topicHref } from "./topics"

const groups = [
  { label: "Get started", slugs: [""] },
  { label: "Guides", slugs: ["editor", "renderer", "documents", "custom-fields", "controls"] },
  { label: "Reference", slugs: ["api", "changelog"] },
]

export function DocsNav() {
  const path = usePathname().replace(/\/$/, "")

  return (
    <nav className="handbook-nav" aria-label="Documentation sections">
      <div className="handbook-nav__title"><BookOpen size={16} aria-hidden="true" /> Documentation</div>
      {groups.map(group => (
        <div key={group.label} className="docs-nav-group">
          <p>{group.label}</p>
          <div className="docs-nav-links">
            {topics.filter(topic => group.slugs.includes(topic.slug)).map(topic => {
              const href = topicHref(topic.slug)
              const active = path === href.replace(/\/$/, "")
              return (
                <Link key={topic.slug} href={href} aria-current={active ? "page" : undefined}
                  onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>
                  {topic.title}
                </Link>
              )
            })}
          </div>
        </div>
      ))}
    </nav>
  )
}
