import type { Metadata } from "next"
import Link from "next/link"
import { GitFork, Package } from "lucide-react"
import type { ReactNode } from "react"
import { CursorTrail } from "../components/cursor-trail"
import { logoPath, npmUrl, repositoryUrl } from "../components/links"
import { SiteNav } from "../components/site-nav"
import { initializeTheme } from "../components/theme-settings"
import { ThemeToggle } from "../components/theme-toggle"
import "@fontsource-variable/manrope"
import "form-studio-kit/editor/styles.css"
import "./site.css"

export const metadata: Metadata = {
  title: { default: "Form Studio Kit", template: "%s · Form Studio Kit" },
  description: "An embeddable TypeScript form editor and standalone renderer for React.",
  icons: { icon: { url: logoPath, type: "image/svg+xml" } },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script id="site-theme" dangerouslySetInnerHTML={{ __html: initializeTheme }} />
      </head>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <header className="site-header">
          <div className="site-shell site-header__inner">
            <Link className="brand" href="/" aria-label="Form Studio Kit home">
              <img src={logoPath} width="35" height="35" alt="" />
              <span>Form Studio Kit</span>
            </Link>
            <SiteNav />
            <div className="site-header__links">
              <a href={repositoryUrl}><GitFork size={17} aria-hidden="true" /> GitHub</a>
              <a href={npmUrl}><Package size={17} aria-hidden="true" /> npm</a>
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main id="main">{children}</main>
        <footer className="site-footer">
          <div className="site-shell site-footer__inner">
            <span className="footer-brand">
              <img src={logoPath} width="25" height="25" alt="" />
              <span>Form Studio Kit <span className="footer-divider">·</span> MIT licensed</span>
            </span>
            <div>
              <Link href="/docs/changelog/">Changelog</Link>
              <a href={repositoryUrl}>Source on GitHub</a>
              <a href={npmUrl}>Package on npm</a>
            </div>
          </div>
        </footer>
        <CursorTrail />
      </body>
    </html>
  )
}
