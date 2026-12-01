import type { ReactNode } from "react"
import { Entrance } from "../components/motion"

export default function Template({ children }: { children: ReactNode }) {
  return <Entrance className="route-content">{children}</Entrance>
}
