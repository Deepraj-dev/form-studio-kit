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

for (const entry of ["editor", "renderer"]) {
  copyFileSync(new URL(`src/${entry}/styles.css`, root), new URL(`${entry}/styles.css`, output))
  writeFileSync(new URL(`${entry}/styles.d.ts`, output), "export {}\n")
}
