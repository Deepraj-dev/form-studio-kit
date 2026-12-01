import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"
import { gzipSync } from "node:zlib"
import { build } from "esbuild"

const root = fileURLToPath(new URL("../", import.meta.url))
const fixture = join(root, "tests", "integration", "app")
const { values: options } = parseArgs({
  options: { browser: { type: "boolean" }, tarball: { type: "string" } },
})
const temp = mkdtempSync(join(tmpdir(), "form-studio-kit-consumer-"))
const app = join(temp, "app")
const npmCli = process.env.npm_execpath

function npm(cwd, args, capture = false) {
  assert.ok(npmCli, "Run this script with npm run test:integration.")
  return execFileSync(process.execPath, [npmCli, ...args], {
    cwd,
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
  })
}

async function buildBrowserApp(name, component) {
  return build({
    absWorkingDir: app,
    stdin: {
      contents: [
        'import { createRoot } from "react-dom/client"',
        `import { ${component} } from "./${name}-app.tsx"`,
        `import "form-studio-kit/${name}/styles.css"`,
        `createRoot(document.getElementById("root")).render(<${component} />)`,
      ].join("\n"),
      resolveDir: app,
      loader: "tsx",
    },
    outfile: join(app, `${name}.js`),
    bundle: true,
    write: false,
    minify: true,
    metafile: true,
    jsx: "automatic",
    platform: "browser",
    target: "es2022",
    define: { "process.env.NODE_ENV": '"production"' },
  })
}

function javascript(result) {
  const file = result.outputFiles.find(file => file.path.endsWith(".js"))
  assert.ok(file, "Expected a JavaScript bundle.")
  return file
}

function assertRendererIsolation(result) {
  const modules = Object.keys(result.metafile.inputs).map(input => input.replaceAll("\\", "/"))
  assert.ok(modules.some(input => input.includes("form-studio-kit/dist/renderer/")))
  assert.ok(!modules.some(input => /form-studio-kit\/(dist|src)\/editor\//.test(input)),
    "Renderer-only consumer included code or styles from the editor.")
  assert.ok(!modules.some(input => /node_modules\/(?:@dnd-kit\/|react-dnd\/|@hello-pangea\/dnd\/|sortablejs\/)/.test(input)),
    "Renderer-only consumer included a drag-and-drop library.")
}

function reportSize(name, result) {
  const js = javascript(result).contents
  const css = result.outputFiles.find(file => file.path.endsWith(".css"))?.contents
  return {
    entry: name,
    "JS bytes": js.length,
    "JS gzip bytes": gzipSync(js, { level: 9 }).length,
    "CSS bytes": css?.length ?? 0,
    "CSS gzip bytes": css ? gzipSync(css, { level: 9 }).length : 0,
  }
}

function verifyInstalledPackage() {
  const installed = join(app, "node_modules", "form-studio-kit")
  const manifest = JSON.parse(readFileSync(join(installed, "package.json"), "utf8"))
  assert.equal(manifest.license, "MIT")
  assert.deepEqual(readdirSync(installed).filter(entry => entry !== "node_modules").sort(), ["LICENSE", "README.md", "dist", "package.json", "website"])
  assert.deepEqual(readdirSync(join(installed, "website")), ["public"])
  assert.deepEqual(readdirSync(join(installed, "website", "public")), ["form-studio-kit.svg"])
  assert.deepEqual(Object.keys(manifest.exports).sort(), [".", "./controls", "./editor", "./editor/styles.css", "./renderer", "./renderer/styles.css"])
  assert.equal(manifest.types, manifest.exports["."].types)

  for (const [entry, targets] of Object.entries(manifest.exports)) {
    for (const target of Object.values(targets)) {
      assert.ok(target.startsWith("./dist/") && existsSync(join(installed, target)), `Missing packed target for ${entry}: ${target}`)
    }
  }
}

try {
  cpSync(fixture, app, { recursive: true })
  let tarball = options.tarball && resolve(root, options.tarball)
  if (!tarball) {
    const [packed] = JSON.parse(npm(root, ["pack", "--silent", "--json", "--pack-destination", temp], true))
    tarball = join(temp, packed.filename)
  }
  npm(app, ["ci", "--ignore-scripts", "--no-audit", "--no-fund"])
  npm(app, ["install", "--no-save", "--package-lock=false", "--ignore-scripts", "--no-audit", "--no-fund", tarball])
  verifyInstalledPackage()

  const tsc = join(root, "node_modules", "typescript", "bin", "tsc")
  for (const settings of [[], ["--module", "ESNext", "--moduleResolution", "Bundler"]]) {
    execFileSync(process.execPath, [tsc, "-p", join(app, "tsconfig.json"), ...settings], { cwd: app, stdio: "inherit" })
  }
  await build({
    absWorkingDir: app,
    entryPoints: ["smoke.tsx"],
    outfile: join(app, "smoke.mjs"),
    bundle: true,
    packages: "external",
    format: "esm",
    jsx: "automatic",
    platform: "node",
  })
  execFileSync(process.execPath, ["smoke.mjs"], { cwd: app, stdio: "inherit" })

  const [renderer, editor] = await Promise.all([
    buildBrowserApp("renderer", "RendererApp"),
    buildBrowserApp("editor", "EditorApp"),
  ])
  assertRendererIsolation(renderer)
  assert.ok(renderer.outputFiles.some(file => file.path.endsWith(".css") && file.text.includes(".fsk-dropdown")),
    "The shared controls CSS is missing from the standalone renderer.")
  assert.ok(Object.keys(editor.metafile.inputs).some(input => input.includes("form-studio-kit/dist/editor/")))
  assert.ok(editor.outputFiles.some(file => file.path.endsWith(".css") && file.contents.length > 0),
    "The editor stylesheet was removed from the consumer bundle.")
  console.log("Renderer-only dependency graph excludes the editor and drag-and-drop libraries.")
  console.table([reportSize("Renderer only", renderer), reportSize("Editor and preview", editor)])

  if (options.browser) {
    const { verifyBrowser } = await import("../tests/integration/browser.mjs")
    await verifyBrowser({
      renderer: javascript(renderer).text,
      editor: javascript(editor).text,
      stylesheet: editor.outputFiles.find(file => file.path.endsWith(".css"))?.text,
    })
  }
} finally {
  rmSync(temp, { recursive: true, force: true })
}
