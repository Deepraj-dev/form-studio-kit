"use client"

import * as Tabs from "@radix-ui/react-tabs"
import type { ReactNode } from "react"

export function ExampleTabs({ label, items }: {
  label: string
  items: { title: string; content: ReactNode }[]
}) {
  return (
    <Tabs.Root defaultValue={items[0]?.title} className="example-tabs">
      <Tabs.List aria-label={label} className="tab-strip">
        {items.map(item => <Tabs.Trigger key={item.title} className="tab-trigger" value={item.title}>{item.title}</Tabs.Trigger>)}
      </Tabs.List>
      {items.map(item => <Tabs.Content key={item.title} value={item.title} className="tab-panel">{item.content}</Tabs.Content>)}
    </Tabs.Root>
  )
}
