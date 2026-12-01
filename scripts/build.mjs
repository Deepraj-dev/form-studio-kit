import { execFileSync } from "node:child_process"
import { copyFileSync, rmSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

const root = new URL("../", import.meta.url)
const compiler = fileURLToPath(new URL("node_modules/typescript/bin/tsc", root))
const output = new URL("dist/", root)

rmSync(output, { recursive: true, force: true })
execFileSync(process.execPath, [compiler, "-p", "tsconfig.json"], {
  cwd: root,
  stdio: "inherit",
})

copyFileSync(new URL("src/editor/styles.css", root), new URL("editor/styles.css", output))
writeFileSync(new URL("editor/styles.d.ts", output), "export {}\n")
