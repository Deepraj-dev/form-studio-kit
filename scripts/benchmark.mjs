import assert from "node:assert/strict"
import { arch, cpus, platform } from "node:os"
import { performance } from "node:perf_hooks"
import { parseFormDocument } from "../dist/index.js"
import { builtInFields } from "../dist/renderer/index.js"
import { updateField } from "../dist/editor/document-edits.js"
import { createHistory, recordEdit } from "../dist/editor/history.js"
import { moveField } from "../dist/editor/reorder.js"

const sizes = [100, 500, 1000]
const warmup = 40
const iterations = 200

function fixture(size) {
  const sections = Array.from({ length: 5 }, (_, index) => ({ id: `section-${index}`, title: `Section ${index + 1}` }))
  const fields = Array.from({ length: size }, (_, index) => ({
    id: `field-${index}`,
    name: `field${index}`,
    type: "text",
    label: `Field ${index}`,
    sectionId: sections[index % sections.length].id,
    config: { placeholder: "Enter text" },
    ...(index > 0 && index % 10 === 0 ? {
      showWhen: { fieldId: "field-0", operator: "equals", value: "active" },
    } : {}),
  }))
  const result = parseFormDocument({ schemaVersion: 1, id: "benchmark", title: "Benchmark", sections, fields }, builtInFields)
  assert.ok(result.success)
  return result.document
}

function measure(run) {
  for (let iteration = 0; iteration < warmup; iteration++) run(iteration)

  const samples = Array.from({ length: iterations }, (_, iteration) => {
    const start = performance.now()
    run(iteration)
    return performance.now() - start
  }).sort((left, right) => left - right)

  const percentile = quantile => Number(samples[Math.ceil(iterations * quantile) - 1].toFixed(3))
  return { "p50 ms": percentile(.5), "p95 ms": percentile(.95) }
}

const results = []
for (const size of sizes) {
  const document = fixture(size)
  let history = createHistory(document)
  const selected = document.fields.at(-1).id
  results.push({ fields: size, operation: "Property edit + validation + history", ...measure(iteration => {
    const current = history.present.document
    const original = current.fields.at(-1)
    const result = updateField(current, { ...original, label: `Updated ${iteration}` }, builtInFields)
    assert.ok(result.success)
    history = recordEdit(history, { document: result.document, selectedId: selected }, selected, "label")
  }) })

  let moved = document
  results.push({ fields: size, operation: "Cross-section move", ...measure(iteration => {
    const sectionId = iteration % 2 === 0 ? "section-0" : "section-4"
    const result = moveField(moved, selected, { sectionId, beforeId: undefined })
    assert.ok(result)
    moved = result
  }) })
}

console.log(`Node ${process.version}, ${platform()} ${arch()}, ${cpus()[0]?.model ?? "unknown CPU"}`)
console.log(`${warmup} warmup iterations and ${iterations} measured iterations per operation and form size.`)
console.table(results)
