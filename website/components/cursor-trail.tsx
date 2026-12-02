"use client"

import { motion, useSpring } from "motion/react"
import { useEffect } from "react"

const positionSpring = { stiffness: 500, damping: 40, mass: .35 }
const opacitySpring = { stiffness: 290, damping: 30, mass: .35 }

export function CursorTrail() {
  const x = useSpring(0, positionSpring)
  const y = useSpring(0, positionSpring)
  const opacity = useSpring(0, opacitySpring)

  useEffect(() => {
    const preference = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)")
    const root = document.documentElement
    let active = false
    let idleTimer: number | undefined

    function hide() {
      window.clearTimeout(idleTimer)
      active = false
      opacity.set(0)
    }

    function follow(event: PointerEvent) {
      if (event.pointerType !== "mouse" || event.buttons !== 0) return
      if (active) {
        x.set(event.clientX)
        y.set(event.clientY)
      } else {
        x.jump(event.clientX)
        y.jump(event.clientY)
        opacity.set(1)
        active = true
      }
      window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(hide, 250)
    }

    function sync() {
      if (preference.matches) {
        window.addEventListener("pointermove", follow, { passive: true })
      } else {
        window.removeEventListener("pointermove", follow)
        hide()
      }
    }

    sync()
    preference.addEventListener("change", sync)
    root.addEventListener("pointerleave", hide)
    window.addEventListener("pointerdown", hide, { capture: true, passive: true })
    window.addEventListener("blur", hide)
    return () => {
      window.clearTimeout(idleTimer)
      preference.removeEventListener("change", sync)
      root.removeEventListener("pointerleave", hide)
      window.removeEventListener("pointermove", follow)
      window.removeEventListener("pointerdown", hide, true)
      window.removeEventListener("blur", hide)
    }
  }, [x, y, opacity])

  return (
    <div className="site-cursor-trail" aria-hidden="true">
      <motion.span style={{ x, y, opacity }} />
    </div>
  )
}
