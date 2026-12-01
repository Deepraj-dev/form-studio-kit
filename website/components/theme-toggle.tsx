"use client"

import { Moon, Sun } from "lucide-react"
import { useEffect, useRef } from "react"
import { darkColorScheme, themeStorageKey } from "./theme-settings"

export function ThemeToggle() {
  const hasOverride = useRef(false)

  useEffect(() => {
    const preference = window.matchMedia(darkColorScheme)
    function syncPreference() {
      if (!hasOverride.current) document.documentElement.dataset.theme = preference.matches ? "dark" : "light"
    }
    try {
      const saved = window.localStorage.getItem(themeStorageKey)
      hasOverride.current = saved === "dark" || saved === "light"
      if (hasOverride.current && saved) document.documentElement.dataset.theme = saved
    } catch {
      // Storage can be disabled independently of the theme switch.
    }
    syncPreference()
    preference.addEventListener("change", syncPreference)
    return () => preference.removeEventListener("change", syncPreference)
  }, [])

  function toggle() {
    const root = document.documentElement
    const next = root.dataset.theme === "dark" ? "light" : "dark"
    hasOverride.current = true
    root.dataset.theme = next
    try {
      window.localStorage.setItem(themeStorageKey, next)
    } catch {
      // Keep the chosen theme in the current page.
    }
  }

  return (
    <button type="button" className="theme-toggle" onClick={toggle}>
      <span className="theme-toggle__dark">
        <Moon size={18} aria-hidden="true" />
        <span className="sr-only">Switch to dark mode</span>
      </span>
      <span className="theme-toggle__light">
        <Sun size={18} aria-hidden="true" />
        <span className="sr-only">Switch to light mode</span>
      </span>
    </button>
  )
}
