import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { cpSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { gzipSync } from "node:zlib"
import { build } from "esbuild"

const root = fileURLToPath(new URL("../", import.meta.url))
const fixture = join(root, "tests", "integration", "app")
const temp = mkdtempSync(join(tmpdir(), "react-studio-kit-consumer-"))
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

async function buildBrowserApp(name, component, includeStyles = false) {
  return build({
    absWorkingDir: app,
    stdin: {
      contents: [
        'import { createRoot } from "react-dom/client"',
        `import { ${component} } from "./${name}-app.tsx"`,
        ...(includeStyles ? ['import "react-studio-kit/editor/styles.css"'] : []),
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
  assert.ok(modules.some(input => input.includes("react-studio-kit/dist/renderer/")))
  assert.ok(!modules.some(input => /react-studio-kit\/(dist|src)\/editor\//.test(input)),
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

try {
  cpSync(fixture, app, { recursive: true })
  const [packed] = JSON.parse(npm(root, ["pack", "--silent", "--json", "--pack-destination", temp], true))
  npm(app, ["ci", "--ignore-scripts", "--no-audit", "--no-fund"])
  npm(app, ["install", "--no-save", "--package-lock=false", "--ignore-scripts", "--no-audit", "--no-fund", join(temp, packed.filename)])

  execFileSync(process.execPath, [join(root, "node_modules", "typescript", "bin", "tsc"), "-p", join(app, "tsconfig.json")], {
    cwd: app,
    stdio: "inherit",
  })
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
    buildBrowserApp("editor", "EditorApp", true),
  ])
  assertRendererIsolation(renderer)
  assert.ok(Object.keys(editor.metafile.inputs).some(input => input.includes("react-studio-kit/dist/editor/")))
  console.log("Renderer-only dependency graph excludes the editor and drag-and-drop libraries.")
  console.table([reportSize("Renderer only", renderer), reportSize("Editor and preview", editor)])

  if (process.argv.includes("--browser")) {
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
