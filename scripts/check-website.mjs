import assert from "node:assert/strict"
import { existsSync, readFileSync, statSync } from "node:fs"
import { extname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants.js"
import config, { pagesBasePath, repositoryUrl } from "../website/next.config.mjs"

const output = fileURLToPath(new URL("../website/out/", import.meta.url))
const origin = "https://form-studio-kit.test"
const base = pagesBasePath
const development = config(PHASE_DEVELOPMENT_SERVER)
const production = config(PHASE_PRODUCTION_BUILD)
assert.equal(development.basePath, "", "Local development should serve the home page at /.")
assert.deepEqual(await development.redirects(), [{ source: `${base}/:path*`, destination: "/:path*", permanent: false }])
assert.equal(production.basePath, base)
assert.equal(production.output, "export")
const { values: options } = parseArgs({ options: { browser: { type: "boolean" } } })
const primaryRoutes = [
  { path: "/", title: "Add a form builder to your" },
  { path: "/playground/", title: "Form playground" },
  { path: "/docs/", title: "Quickstart" },
]
const guides = [
  { path: "/docs/editor/", title: "Form editor", anchor: "mount" },
  { path: "/docs/renderer/", title: "Renderer", anchor: "load" },
  { path: "/docs/documents/", title: "JSON and migrations", anchor: "migrations" },
  { path: "/docs/custom-fields/", title: "Custom fields", anchor: "register" },
  { path: "/docs/api/", title: "API reference", anchor: "api-root" },
]
const routes = [...primaryRoutes, ...guides]
const checkedStylesheets = new Set()
let fontCount = 0

function exportedFile(url) {
  const { pathname } = new URL(url)
  if (pathname !== base && !pathname.startsWith(`${base}/`)) return undefined

  const suffix = decodeURIComponent(pathname.slice(base.length)).replace(/^\/+/, "")
  const target = resolve(output, suffix)
  if (relative(output, target).startsWith("..")) return undefined
  if (!existsSync(target)) return undefined
  return statSync(target).isDirectory() ? join(target, "index.html") : target
}

const icon = `${base}/form-studio-kit.svg`
assert.ok(existsSync(join(output, ".nojekyll")), "Expected GitHub Pages .nojekyll file in the export.")
assert.ok(existsSync(exportedFile(origin + icon)), "The published icon asset is missing.")

for (const { path, title, anchor } of routes) {
  const pageUrl = origin + base + path
  const file = exportedFile(pageUrl)
  assert.ok(file && existsSync(file), `Missing direct route: ${base}${path}`)
  const html = readFileSync(file, "utf8")
  assert.ok(html.includes(title), `Missing content for ${path}`)
  assert.ok(html.includes(`href="${icon}"`), `Missing base-path icon reference for ${path}`)

  for (const route of primaryRoutes) {
    assert.ok(html.includes(`href="${base}${route.path}"`), `Missing navigation target ${base}${route.path} on ${path}`)
  }

  const references = [...html.matchAll(/\s(?:href|src)="([^"]+)"/g)].map(match => match[1])
  const assets = references.filter(ref => ref.includes("/_next/static/"))
  assert.ok(assets.some(asset => asset.endsWith(".js")), `No JavaScript chunks on ${path}`)
  assert.ok(assets.some(asset => asset.endsWith(".css")), `No CSS chunks on ${path}`)
  for (const ref of references.filter(ref => ref.startsWith("/") && !ref.startsWith("//"))) {
    const target = exportedFile(new URL(ref, pageUrl))
    assert.ok(target && existsSync(target), `Broken reference ${ref} on ${path}`)
    if (extname(target) !== ".css" || checkedStylesheets.has(target)) continue
    checkedStylesheets.add(target)
    const stylesheet = readFileSync(target, "utf8")
    for (const [, asset] of stylesheet.matchAll(/url\(["']?([^"'\)]+\.woff2)["']?\)/g)) {
      const font = exportedFile(new URL(asset, new URL(ref, pageUrl)))
      assert.ok(font && existsSync(font), `Missing self-hosted font: ${asset}`)
      fontCount++
    }
  }
  if (anchor) {
    assert.ok(html.includes(`id="${anchor}"`) && html.includes(`href="#${anchor}"`), `Missing outline target ${anchor} on ${path}`)
  }
}
assert.ok(fontCount > 0, "Expected the export to reference a self-hosted font.")

const docs = readFileSync(exportedFile(origin + base + "/docs/"), "utf8")
for (const guide of guides) {
  assert.ok(docs.includes(`href="${base}${guide.path}"`), `Missing navigation to ${guide.path}.`)
}
assert.ok(docs.includes(`href="${repositoryUrl}"`), "Missing the repository link.")
assert.match(docs, /href="https:\/\/www\.npmjs\.com\/package\/form-studio-kit"/)
console.log(`Verified all ${routes.length} direct routes, documentation navigation, icon, and compiled assets under ${base}/.`)

if (options.browser) {
  const { chromium } = await import("playwright-core")
  const channel = process.env.FSK_BROWSER_CHANNEL
  const browser = await chromium.launch(channel ? { channel } : {})
  try {
    const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } })
    page.setDefaultTimeout(10_000)
    const appErrors = []
    page.on("pageerror", error => appErrors.push(error.message))
    const mime = {
      ".html": "text/html",
      ".css": "text/css",
      ".js": "application/javascript",
      ".svg": "image/svg+xml",
      ".txt": "text/plain",
      ".woff2": "font/woff2",
    }
    await page.route(`${origin}/**`, route => {
      const path = exportedFile(route.request().url())
      return path && existsSync(path)
        ? route.fulfill({ path, contentType: mime[extname(path)] })
        : route.fulfill({ status: 404 })
    })

    await page.goto(origin + base + "/")
    const logo = page.getByRole("link", { name: "Form Studio Kit home" }).locator("img")
    assert.equal(await logo.evaluate(image => image.complete && image.naturalWidth > 0), true)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true)
    const heroExample = page.getByRole("region", { name: "Onboarding visibility example" })
    await heroExample.getByLabel("Account type").selectOption("personal")
    await heroExample.getByLabel("Company name").waitFor({ state: "hidden" })
    await heroExample.getByLabel("Account type").selectOption("business")
    await heroExample.getByLabel("Company name").waitFor()
    await page.setViewportSize({ width: 1440, height: 2300 })
    assert.equal(await page.locator("footer").evaluate(footer =>
      Math.ceil(footer.getBoundingClientRect().bottom) >= window.innerHeight), true)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole("link", { name: "Open playground" }).click()
    await page.getByRole("heading", { name: "Form playground", exact: true }).waitFor()
    await page.goto(origin + base + "/docs/")
    await page.getByRole("heading", { name: "Quickstart" }).waitFor()
    await page.getByRole("navigation", { name: "Documentation sections" }).getByRole("link", { name: "Renderer" }).click()
    await page.getByRole("heading", { name: "Renderer", exact: true }).waitFor()
    await page.getByText("SavedForm.tsx", { exact: true }).waitFor()
    await page.goto(origin + base + "/playground/")

    const form = page.getByRole("form", { name: "Team onboarding" })
    await form.getByLabel("Account type").selectOption("business")
    await form.getByLabel("Company name").fill("Acme Studio")
    await form.getByRole("button", { name: "Submit preview" }).click()
    const payload = page.getByRole("tabpanel", { name: "Submitted values" }).locator("pre")
    await payload.waitFor()
    assert.deepEqual(JSON.parse(await payload.textContent()), { accountType: "business", companyName: "Acme Studio" })

    const json = page.getByRole("textbox", { name: "Form document JSON" })
    const jsonTab = page.getByRole("tab", { name: "Form JSON" })
    const editorTab = page.getByRole("tab", { name: "Editor", exact: true })
    await jsonTab.click()
    await page.getByRole("button", { name: "Export JSON" }).click()
    const exported = await json.inputValue()
    assert.equal(JSON.parse(exported).schemaVersion, 1)
    await page.getByRole("button", { name: /^Blank form/ }).click()
    await jsonTab.click()
    await json.fill(exported)
    await page.getByRole("button", { name: "Import JSON" }).click()
    await form.waitFor()

    await page.getByLabel("Load example").selectOption("legacy")
    await page.getByText("Migrated schema 0 → 1.").waitFor()
    const legacyForm = page.getByRole("form", { name: "Legacy team onboarding" })
    assert.equal(JSON.parse(await json.inputValue()).fields[0].name, "fullName")

    await json.fill('{"schemaVersion":42}')
    await page.getByRole("button", { name: "Import JSON" }).click()
    await page.getByRole("alert").filter({ hasText: "Unsupported schemaVersion 42" }).waitFor()
    await editorTab.click()
    await legacyForm.waitFor()
    assert.deepEqual(appErrors, [])
    console.log("Browser checked mobile layout, direct navigation, submission, round-trip import, and migration.")
  } finally {
    await browser.close()
  }
}
