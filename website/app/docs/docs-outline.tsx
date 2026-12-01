"use client"

import { useEffect, useState } from "react"

type SectionLink = { id: string; label: string }

export function DocsOutline({ sections }: { sections: readonly SectionLink[] }) {
  const [active, setActive] = useState<string | undefined>(sections[0]?.id)

  useEffect(() => {
    let frame = 0
    const elements = sections.map(({ id }) => document.getElementById(id))

    function update() {
      frame = 0
      const fragmentIndex = sections.findIndex(section => `#${section.id}` === window.location.hash)
      const fragmentTop = elements[fragmentIndex]?.getBoundingClientRect().top
      if (fragmentTop !== undefined && fragmentTop >= 0 && fragmentTop < window.innerHeight / 2) {
        setActive(sections[fragmentIndex]?.id)
        return
      }
      const nearBottom = window.scrollY > 0
        && Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 2
      if (nearBottom) {
        setActive(sections.at(-1)?.id)
        return
      }
      const current = elements.findLastIndex(section => section && section.getBoundingClientRect().top <= 96)
      setActive(sections[Math.max(0, current)]?.id)
    }

    function schedule() {
      if (frame === 0) frame = window.requestAnimationFrame(update)
    }

    schedule()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    window.addEventListener("hashchange", schedule)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      window.removeEventListener("hashchange", schedule)
    }
  }, [sections])

  return (
    <nav aria-label="On this page" className="docs-outline-links">
      {sections.map(({ id, label }) => (
        <a key={id} href={`#${id}`} aria-current={active === id ? "location" : undefined} onClick={() => setActive(id)}>{label}</a>
      ))}
    </nav>
  )
}
