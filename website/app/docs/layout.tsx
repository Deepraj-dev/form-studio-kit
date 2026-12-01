import type { ReactNode } from "react"
import { DocsNav } from "./docs-nav"

export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site-shell handbook">
      <aside className="handbook-sidebar">
        <div className="handbook-sidebar__desktop"><DocsNav /></div>
        <details className="handbook-sidebar__mobile">
          <summary>Documentation menu</summary>
          <DocsNav />
        </details>
      </aside>
      {children}
    </div>
  )
}
