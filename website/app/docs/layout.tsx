import type { ReactNode } from "react"
import { DocsNav } from "./docs-nav"

export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site-shell handbook">
      <aside className="handbook-sidebar"><DocsNav /></aside>
      {children}
    </div>
  )
}
