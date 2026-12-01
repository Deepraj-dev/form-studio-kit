export const themeStorageKey = "form-studio-kit-theme"
export const darkColorScheme = "(prefers-color-scheme: dark)"

export const initializeTheme = `
  (() => {
    let saved;
    try { saved = localStorage.getItem(${JSON.stringify(themeStorageKey)}); } catch {}
    const system = matchMedia(${JSON.stringify(darkColorScheme)}).matches ? "dark" : "light";
    document.documentElement.dataset.theme = saved === "dark" || saved === "light" ? saved : system;
  })();
`
