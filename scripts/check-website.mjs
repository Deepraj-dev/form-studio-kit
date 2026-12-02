import assert from "node:assert/strict"
import { existsSync, readFileSync, statSync } from "node:fs"
import { extname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"
import { runInNewContext } from "node:vm"
import ts from "typescript"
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
  { path: "/", title: "Build forms visually." },
  { path: "/playground/", title: "Form playground" },
  { path: "/docs/", title: "Quickstart" },
]
const guides = [
  { path: "/docs/editor/", title: "Form editor", anchor: "mount" },
  { path: "/docs/renderer/", title: "Renderer", anchor: "load" },
  { path: "/docs/documents/", title: "JSON and migrations", anchor: "migrations" },
  { path: "/docs/custom-fields/", title: "Custom fields", anchor: "register" },
  { path: "/docs/controls/", title: "Controls", anchor: "try-controls" },
  { path: "/docs/api/", title: "API reference", anchor: "api-root" },
  { path: "/docs/changelog/", title: "Changelog", anchor: "version-0-2-0" },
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
  const theme = html.match(/<script id="site-theme">([\s\S]*?)<\/script>/)?.[1]
  assert.ok(theme && html.indexOf('id="site-theme"') < html.indexOf("<body"), `Missing pre-paint theme script on ${path}`)
  assert.ok(html.includes('class="theme-toggle"'), `Missing theme switch on ${path}`)
  assert.ok(html.includes('class="site-cursor-trail" aria-hidden="true"'), `Missing decorative cursor trail on ${path}`)
  for (const [saved, systemDark, expected] of [[null, true, "dark"], ["dark", false, "dark"], ["light", true, "light"], ["invalid", false, "light"], [undefined, true, "dark"]]) {
    const dataset = {}
    runInNewContext(theme, {
      localStorage: { getItem(key) {
        assert.equal(key, "form-studio-kit-theme")
        if (saved === undefined) throw new Error("Storage unavailable")
        return saved
      } },
      matchMedia: () => ({ matches: systemDark }),
      document: { documentElement: { dataset } },
    })
    assert.equal(dataset.theme, expected, `Incorrect initial theme on ${path}`)
  }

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
  if (path.startsWith("/docs/")) {
    const outlines = [...html.matchAll(/<nav aria-label="On this page" class="docs-outline-links">([\s\S]*?)<\/nav>/g)]
    const sections = [...html.matchAll(/<section id="([^"]+)" aria-labelledby="[^"]+"><h2 id="[^"]+">([^<]+)<\/h2>/g)]
      .map(([, id, label]) => [id, label])
    assert.ok(sections.length > 0, `Missing sections on ${path}`)
    assert.equal(outlines.length, 2, `Expected a desktop and mobile outline on ${path}`)
    for (const [, outline] of outlines) {
      const links = [...outline.matchAll(/<a href="#([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(([, id, label]) => [id, label])
      assert.deepEqual(links, sections, `Outline links differ from actual headings on ${path}`)
    }
    if (anchor) assert.ok(sections.some(([id]) => id === anchor), `Missing deep link ${anchor} on ${path}`)
  }
}
assert.ok(fontCount > 0, "Expected the export to reference a self-hosted font.")

const docs = readFileSync(exportedFile(origin + base + "/docs/"), "utf8")
for (const guide of guides) {
  assert.ok(docs.includes(`href="${base}${guide.path}"`), `Missing navigation to ${guide.path}.`)
}
assert.doesNotMatch(docs, /id="whats-new"/, "Release notes belong on the Changelog page.")
assert.ok(docs.includes(`href="${repositoryUrl}"`), "Missing the repository link.")
assert.match(docs, /href="https:\/\/www\.npmjs\.com\/package\/form-studio-kit"/)
const manifestPath = new URL("../package.json", import.meta.url)
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"))
const apiPage = readFileSync(exportedFile(origin + base + "/docs/api/"), "utf8")
let apiCount = 0

for (const [entry, target] of Object.entries(manifest.exports)) {
  const importPath = entry === "." ? manifest.name : manifest.name + entry.slice(1)
  if (entry.endsWith(".css")) {
    assert.ok(apiPage.includes(`data-api-stylesheet="${importPath}"`), `Missing stylesheet ${importPath} in API reference`)
    continue
  }
  const declarations = ts.createSourceFile(target.types, readFileSync(new URL(target.types, manifestPath), "utf8"), ts.ScriptTarget.Latest)
  const expected = []
  for (const statement of declarations.statements) {
    if (ts.isExportDeclaration(statement) && statement.exportClause && ts.isNamedExports(statement.exportClause)) {
      for (const name of statement.exportClause.elements) expected.push(`${name.name.text}:${statement.isTypeOnly || name.isTypeOnly ? "type" : "value"}`)
      continue
    }
    if (!ts.canHaveModifiers(statement) || !ts.getModifiers(statement)?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword)) continue
    if (ts.isVariableStatement(statement)) {
      for (const variable of statement.declarationList.declarations) expected.push(`${variable.name.getText(declarations)}:value`)
    } else if (ts.isFunctionDeclaration(statement) || ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) {
      const kind = ts.isFunctionDeclaration(statement) ? "value" : "type"
      if (statement.name) expected.push(`${statement.name.text}:${kind}`)
    }
  }
  const start = apiPage.indexOf(`data-api-module="${importPath}"`)
  assert.notEqual(start, -1, `Missing API module ${importPath}`)
  const block = apiPage.slice(start).split("</section>")[0]
  const actual = [...block.matchAll(/data-api-export="([^"]+)" data-api-kind="(type|value)"/g)]
    .map(([, name, kind]) => `${name}:${kind}`)
  assert.deepEqual(actual.sort(), expected.sort(), `API docs drifted from the public exports of ${importPath}`)
  apiCount += actual.length
}
console.log(`Verified ${apiCount} named APIs and types plus stylesheet exports against the package declarations.`)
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
    function pageRoute(route) {
      const path = exportedFile(route.request().url())
      return path && existsSync(path)
        ? route.fulfill({ path, contentType: mime[extname(path)] })
        : route.fulfill({ status: 404 })
    }
    await page.route(`${origin}/**`, pageRoute)

    await page.emulateMedia({ reducedMotion: "no-preference" })
    await page.goto(origin + base + "/")
    const trail = page.locator(".site-cursor-trail")
    await trail.waitFor()
    assert.equal(await trail.evaluate(element => getComputedStyle(element).pointerEvents), "none")
    await page.mouse.move(145, 220, { steps: 5 })
    await page.waitForFunction(() => {
      const ring = document.querySelector(".site-cursor-trail span")
      return Number(getComputedStyle(ring).opacity) > .15
        && Math.abs(ring.getBoundingClientRect().x + ring.getBoundingClientRect().width / 2 - 145) < 6
    })
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector(".site-cursor-trail span")).opacity) < .01)
    await page.emulateMedia({ reducedMotion: "reduce" })
    await trail.waitFor({ state: "hidden" })

    await page.emulateMedia({ colorScheme: "dark" })
    await page.goto(origin + base + "/docs/")
    const lightToggle = page.getByRole("button", { name: "Switch to light mode" })
    await lightToggle.waitFor()
    assert.equal(await page.locator("html").getAttribute("data-theme"), "dark")
    await lightToggle.press("Enter")
    await page.getByRole("button", { name: "Switch to dark mode" }).waitFor()
    await page.goto(origin + base + "/playground/")
    assert.equal(await page.locator("html").getAttribute("data-theme"), "light")
    await page.getByRole("button", { name: "Switch to dark mode" }).click()
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark")
    const panel = page.locator(".fsk-editor__panel").first()
    assert.equal(await panel.evaluate(element => getComputedStyle(element).backgroundColor), "rgb(28, 22, 43)")
    await page.evaluate(() => localStorage.removeItem("form-studio-kit-theme"))
    await page.emulateMedia({ colorScheme: "light" })

    const narrowPage = await browser.newPage({ isMobile: true, hasTouch: true, reducedMotion: "reduce" })
    try {
      await narrowPage.route(`${origin}/**`, pageRoute)
      await narrowPage.emulateMedia({ reducedMotion: "no-preference" })
      await narrowPage.goto(origin + base + "/")
      assert.equal(await narrowPage.locator(".site-cursor-trail").isVisible(), false)
      await narrowPage.emulateMedia({ reducedMotion: "reduce" })
      for (const width of [320, 390, 768, 1024, 1440]) {
        await narrowPage.setViewportSize({ width, height: 844 })
        for (const { path } of routes) {
          await narrowPage.goto(origin + base + path)
          await narrowPage.evaluate(() => document.fonts.ready)
          assert.deepEqual(await narrowPage.evaluate(() => ({
            viewport: document.documentElement.clientWidth,
            content: document.documentElement.scrollWidth,
          })), { viewport: width, content: width }, `Page overflow at ${width}px on ${path}`)
        }
      }
      await narrowPage.setViewportSize({ width: 320, height: 640 })
      await narrowPage.goto(origin + base + "/docs/renderer/")
      await narrowPage.locator(".handbook-mobile-outline summary").tap()
      await narrowPage.getByRole("navigation", { name: "On this page" }).getByRole("link").first().tap()
      assert.equal(new URL(narrowPage.url()).hash, "#load")
      assert.equal(await narrowPage.locator(".handbook-content pre").first().evaluate(code => code.scrollWidth > code.clientWidth), true)

      await narrowPage.goto(origin + base + "/playground/")
      const editorNavigation = narrowPage.getByRole("navigation", { name: "Editor sections" })
      await editorNavigation.getByRole("button", { name: "Palette" }).tap()
      await narrowPage.getByRole("button", { name: "Add Text", exact: true }).tap()
      await editorNavigation.getByRole("button", { name: "Properties" }).tap()
      const properties = narrowPage.getByRole("region", { name: "Field properties" })
      assert.equal(await properties.evaluate(panel => panel === document.activeElement), true)
      const longLabel = "Mobile contact details for the team account " + "LongUnbrokenLabel".repeat(5)
      await properties.getByLabel("Field label", { exact: true }).fill(longLabel)
      await narrowPage.getByRole("tab", { name: "Standalone preview" }).tap()
      const preview = narrowPage.getByRole("tabpanel", { name: "Standalone preview" })
      await preview.getByRole("button", { name: "Phone" }).tap()
      await preview.getByRole("button", { name: "Custom CSS" }).tap()
      await preview.locator("form.playground-branded-form").waitFor()
      await preview.locator('[data-width="phone"]').waitFor()
      await preview.getByLabel(longLabel).waitFor()
      assert.equal(await narrowPage.evaluate(() => document.documentElement.scrollWidth), 320)
      await narrowPage.getByRole("tab", { name: "Editor", exact: true }).tap()
      await editorNavigation.getByRole("button", { name: "Palette" }).tap()
      await narrowPage.getByRole("button", { name: "Add Date", exact: true }).tap()
      await narrowPage.getByRole("tab", { name: "Standalone preview" }).tap()
      const date = preview.getByRole("textbox", { name: "Date", exact: true })
      await date.fill("2027-01-15")
      await preview.getByRole("button", { name: "Open calendar" }).tap()
      const calendar = narrowPage.getByRole("dialog", { name: "Choose a date" })
      await calendar.getByRole("grid", { name: "January 2027" }).waitFor()
      await narrowPage.keyboard.press("Escape")
      await calendar.waitFor({ state: "hidden" })
      assert.equal(await date.inputValue(), "2027-01-15")
      await preview.getByRole("button", { name: "Open calendar" }).tap()
      await calendar.getByRole("button", { name: /January 20th, 2027/ }).tap()
      await calendar.waitFor({ state: "hidden" })
      assert.equal(await date.inputValue(), "2027-01-20")
    } finally {
      await narrowPage.close()
    }
    console.log("Checked all routes at 320, 390, 768, 1024, and 1440px, plus touch navigation and editing at 320px.")

    await page.goto(origin + base + "/")
    const logo = page.getByRole("link", { name: "Form Studio Kit home" }).locator("img")
    assert.equal(await logo.evaluate(image => image.complete && image.naturalWidth > 0), true)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true)
    const heroExample = page.getByRole("region", { name: "Onboarding visibility example" })
    const heroAccount = heroExample.getByRole("combobox", { name: "Account type" })
    await heroAccount.focus()
    await heroAccount.press("ArrowDown")
    const personal = page.getByRole("option", { name: "Personal", exact: true })
    await personal.waitFor()
    const menu = page.getByRole("listbox")
    await menu.and(page.locator("[data-positioned]")).waitFor()
    const triggerBounds = await heroAccount.boundingBox()
    const menuBounds = await menu.boundingBox()
    assert.ok(triggerBounds && menuBounds)
    assert.ok(Math.abs(triggerBounds.x - menuBounds.x) <= 1, "Dropdown is offset from its trigger")
    assert.ok(Math.abs(triggerBounds.width - menuBounds.width) <= 1, "Dropdown width differs from its trigger")
    const business = page.getByRole("option", { name: "Business", exact: true })
    const personalBounds = await personal.boundingBox()
    const businessBounds = await business.boundingBox()
    assert.ok(personalBounds && businessBounds && businessBounds.y > personalBounds.y + personalBounds.height,
      "Dropdown options must have space between their hover states")
    await page.keyboard.press("Home")
    await page.keyboard.press("Enter")
    await heroExample.getByLabel("Company name").waitFor({ state: "hidden" })
    await heroAccount.click()
    await page.getByRole("option", { name: "Business", exact: true }).click()
    await heroExample.getByLabel("Company name").waitFor()
    await page.setViewportSize({ width: 1440, height: 2300 })
    assert.equal(await page.locator("footer").evaluate(footer =>
      Math.ceil(footer.getBoundingClientRect().bottom) >= window.innerHeight), true)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole("link", { name: "Open playground" }).click()
    await page.getByRole("heading", { name: "Form playground", exact: true }).waitFor()
    await page.goto(origin + base + "/docs/")
    await page.getByRole("heading", { name: "Quickstart" }).waitFor()
    await page.locator(".handbook-sidebar__mobile summary").click()
    await page.getByRole("navigation", { name: "Documentation sections" }).getByRole("link", { name: "Renderer" }).click()
    await page.getByRole("heading", { name: "Renderer", exact: true }).waitFor()
    await page.getByText("SavedForm.tsx", { exact: true }).waitFor()
    await page.goto(origin + base + "/playground/")

    const editorSelection = page.getByRole("tab", { name: "Editor", exact: true })
    const tabBorder = await editorSelection.evaluate(tab => {
      const style = getComputedStyle(tab)
      return [style.borderBottomLeftRadius, style.borderBottomRightRadius, style.borderBottomWidth]
    })
    assert.deepEqual(tabBorder, ["0px", "0px", "2px"], "The selected tab needs a straight underline.")
    const testForm = page.getByRole("button", { name: "Test form" })
    const buttonColors = () => testForm.evaluate(button => {
      const { color, backgroundColor } = getComputedStyle(button)
      return { color, backgroundColor }
    })
    assert.deepEqual(await buttonColors(), { color: "rgb(255, 255, 255)", backgroundColor: "rgb(88, 60, 201)" })
    await testForm.hover()
    assert.deepEqual(await buttonColors(), { color: "rgb(255, 255, 255)", backgroundColor: "rgb(70, 43, 169)" })
    await testForm.click()
    const form = page.getByRole("form", { name: "Team onboarding" })
    await form.getByRole("combobox", { name: "Account type" }).click()
    await page.getByRole("option", { name: "Business", exact: true }).click()
    await form.getByLabel("Company name").fill("Acme Studio")
    await form.getByRole("button", { name: "Submit", exact: true }).click()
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
    await page.getByRole("button", { name: "Test form" }).click()
    await form.waitFor()

    await page.getByRole("combobox", { name: "Load example" }).click()
    await page.getByRole("option", { name: "Legacy onboarding (v0)", exact: true }).click()
    await page.getByText("Migrated schema 0 → 1.").waitFor()
    const legacyForm = page.getByRole("form", { name: "Legacy team onboarding" })
    assert.equal(JSON.parse(await json.inputValue()).fields[0].key, "fullName")
    const migrated = page.getByRole("region", { name: "Current form JSON" }).locator("pre")
    assert.equal(JSON.parse(await migrated.textContent()).fields[0].name, "fullName")

    await json.fill('{"schemaVersion":42}')
    await page.getByRole("button", { name: "Validate JSON" }).click()
    await page.getByRole("alert").filter({ hasText: "Unsupported schemaVersion 42" }).waitFor()
    await editorTab.click()
    await page.getByRole("button", { name: "Test form" }).click()
    await legacyForm.waitFor()
    await page.getByRole("combobox", { name: "Load example" }).click()
    await page.getByRole("option", { name: "All built-in fields", exact: true }).click()
    const standalone = page.getByRole("tab", { name: "Standalone preview" })
    await standalone.click()
    const allFields = page.getByRole("form", { name: "All built-in fields" })
    await allFields.getByRole("textbox", { name: "Work email" }).fill("avery@example.com")
    await allFields.getByRole("button", { name: "Submit", exact: true }).click()
    assert.equal(JSON.parse(await payload.textContent()).startDate, "2027-01-15")

    await page.getByRole("combobox", { name: "Load example" }).click()
    await page.getByRole("option", { name: "Custom rating field", exact: true }).click()
    await standalone.click()
    const customForm = page.getByRole("form", { name: "Custom rating field" })
    await customForm.getByRole("spinbutton", { name: "Experience rating" }).fill("4")
    await customForm.getByRole("button", { name: "Submit", exact: true }).click()
    assert.deepEqual(JSON.parse(await payload.textContent()), { rating: 4 })

    await page.getByRole("combobox", { name: "Load example" }).click()
    await page.getByRole("option", { name: "Application workflow", exact: true }).click()
    await standalone.click()
    const application = page.getByRole("form", { name: "Team application" })
    const organization = application.getByRole("textbox", { name: "Organization" })
    assert.equal(await organization.inputValue(), "Example Studio")
    await organization.fill("")
    await application.getByRole("button", { name: "Next" }).click()
    await application.getByText("Organization is required.").waitFor()
    assert.equal(await organization.evaluate(input => input === document.activeElement), true)

    await organization.fill("Example Studio")
    await application.getByRole("checkbox", { name: "Integration" }).check()
    await page.getByRole("button", { name: "Save draft" }).click()
    await organization.fill("Discard this edit")
    await application.getByRole("checkbox", { name: "Integration" }).uncheck()
    await page.getByRole("button", { name: "Restore draft" }).click()
    assert.equal(await organization.inputValue(), "Example Studio")
    assert.equal(await application.getByRole("checkbox", { name: "Integration" }).isChecked(), true)

    const next = application.getByRole("button", { name: "Next" })
    const submitApplication = application.getByRole("button", { name: "Submit", exact: true })
    await next.click()
    await application.getByRole("textbox", { name: "Integration notes" }).waitFor()
    const end = application.getByRole("textbox", { name: "End date" })
    await end.fill("2027-01-13")
    await submitApplication.click()
    await application.getByText("End date must be after Start date.").waitFor()
    assert.equal(await end.evaluate(input => input === document.activeElement), true)

    await end.fill("2027-01-16")
    await submitApplication.click()
    assert.equal(await application.getByRole("button", { name: "Submitting…" }).isDisabled(), true)
    await application.getByRole("button", { name: "Reset answers" }).click()
    await organization.waitFor()
    assert.equal(await organization.inputValue(), "Example Studio")

    await next.click()
    await submitApplication.click()
    await application.getByText("This organization is already registered. Enter a different name.").waitFor()
    assert.equal(await organization.inputValue(), "Example Studio")
    assert.equal(await organization.evaluate(input => input === document.activeElement), true)
    await organization.fill("Fresh Studio")
    await next.click()
    await submitApplication.click()
    await payload.waitFor()
    assert.deepEqual(JSON.parse(await payload.textContent()).interests, ["integration"])
    assert.equal(JSON.parse(await payload.textContent()).organization, "Fresh Studio")

    await page.goto(origin + base + "/docs/controls/")
    const controls = page.getByRole("form", { name: "Contact preferences" })
    await controls.getByRole("textbox", { name: "Name", exact: true }).fill("Avery")
    await controls.getByRole("button", { name: "Save preferences" }).click()
    assert.equal(JSON.parse(await page.locator(".controls-demo__result pre").textContent()).name, "Avery")
    assert.deepEqual(appErrors, [])
    console.log("Browser checked mobile layout, direct navigation, submission, round-trip import, and migration.")
  } finally {
    await browser.close()
  }
}
