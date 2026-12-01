"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { motion, MotionConfig } from "motion/react"
import { BookOpen } from "lucide-react"
import { topics, topicHref } from "./topics"

export function DocsNav() {
  const path = usePathname().replace(/\/$/, "")
  return (
    <MotionConfig reducedMotion="user">
      <nav className="handbook-nav" aria-label="Documentation sections">
        <div className="handbook-nav__title"><BookOpen size={16} aria-hidden="true" /> Documentation</div>
        {topics.map(topic => {
          const href = topicHref(topic.slug)
          const active = path === href.replace(/\/$/, "")
          return (
            <Link key={topic.slug} href={href} aria-current={active ? "page" : undefined}>
              {active && <motion.span className="handbook-nav__active" layoutId="doc-topic"
                transition={{ type: "spring", stiffness: 520, damping: 42 }} aria-hidden="true" />}
              <span className="handbook-nav__label">{topic.title}</span>
            </Link>
          )
        })}
      </nav>
    </MotionConfig>
  )
}
