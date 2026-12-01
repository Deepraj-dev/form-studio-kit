import { createHighlighterCore } from "shiki/core"
import { createJavaScriptRegexEngine } from "shiki/engine/javascript"
import json from "shiki/langs/json.mjs"
import tsx from "shiki/langs/tsx.mjs"
import night from "shiki/themes/github-dark.mjs"
import { CodeBlock } from "./code-block"

const highlighter = createHighlighterCore({
  langs: [json, tsx],
  themes: [night],
  engine: createJavaScriptRegexEngine(),
})

export async function SyntaxCode({ code, label, lang = "tsx" }: {
  code: string
  label: string
  lang?: "tsx" | "json"
}) {
  const { tokens } = (await highlighter).codeToTokens(code, { lang, theme: "github-dark" })
  const lines = tokens.map(line => line.map(({ content, color }) => ({ content, color })))
  return <CodeBlock code={code} label={label} lines={lines} />
}
