"use client"

import { MotionConfig, motion, useReducedMotion } from "motion/react"
import type { ReactNode } from "react"

export function Entrance({ children, className }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion()
  return (
    <MotionConfig reducedMotion="user">
      <motion.div className={className} initial={reduced ? false : { y: 9, opacity: .88 }} animate={{ y: 0, opacity: 1 }}
        transition={{ duration: reduced ? 0 : .3, ease: [.22, .7, .32, 1] }}>
        {children}
      </motion.div>
    </MotionConfig>
  )
}
