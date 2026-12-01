"use client"

import { useRef, useState } from "react"
import { Button } from "form-studio-kit/controls"
import { Check, Copy } from "lucide-react"

type CodeLine = { content: string; color?: string }[]

export function CodeBlock({ code, label, compact = false, lines }: {
  code: string
  label?: string
  compact?: boolean
  lines?: CodeLine[]
}) {
  const [message, setMessage] = useState("")
  const codeRef = useRef<HTMLElement>(null)

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setMessage("Copied")
    } catch {
      const element = codeRef.current
      const selection = element?.ownerDocument.getSelection()
      if (element && selection) {
        const range = element.ownerDocument.createRange()
        range.selectNodeContents(element)
        selection.removeAllRanges()
        selection.addRange(range)
        setMessage("Code selected. Use your copy shortcut.")
      } else {
        setMessage("Select the code to copy it.")
      }
    }
  }

  return (
    <div className={`code-block${compact ? " code-block--compact" : ""}`}>
      {label && <div className="code-block__label">{label}</div>}
      <pre tabIndex={0} aria-label={label ?? "Install command"}><code ref={codeRef}>{lines ? lines.map((line, lineIndex) => (
        <span key={lineIndex}>
          {line.map((token, index) => <span key={index} style={{ color: token.color }}>{token.content}</span>)}
          {lineIndex < lines.length - 1 && "\n"}
        </span>
      )) : code}</code></pre>
      <Button className="code-block__copy" onClick={copy} aria-label="Copy code" title="Copy code">
        {message === "Copied" ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
      </Button>
      <span className="sr-only" role="status">{message}</span>
    </div>
  )
}
