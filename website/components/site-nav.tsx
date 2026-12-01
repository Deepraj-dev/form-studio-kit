"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

const links = [
  { label: "Home", href: "/" },
  { label: "Playground", href: "/playground/" },
  { label: "Docs", href: "/docs/" },
]

export function SiteNav() {
  const active = usePathname().replace(/\/$/, "")

  return (
    <nav className="site-nav" aria-label="Main navigation">
      {links.map(({ label, href }) => {
        const route = href.replace(/\/$/, "")
        const isExact = active === route
        const isSection = route && active.startsWith(`${route}/`)
        return <Link key={href} href={href} aria-current={isExact ? "page" : isSection ? "location" : undefined}>{label}</Link>
      })}
    </nav>
  )
}
