import { useEffect, useState } from 'react'
import { remember } from '../lib/places'

type Theme = 'auto' | 'light' | 'dark'
const LABEL: Record<Theme, string> = { auto: 'Thème : auto', light: 'Thème : clair', dark: 'Thème : sombre' }
const NEXT: Record<Theme, Theme> = { auto: 'dark', dark: 'light', light: 'auto' }

/** Applique le thème Alpina (data-al-theme) sur <html> ; « auto » suit le réglage de l'appareil. */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => (remember('theme') as Theme | null) ?? 'auto')
  useEffect(() => {
    document.documentElement.setAttribute('data-al-theme', theme)
    remember('theme', theme)
  }, [theme])
  return (
    <button type="button" className="theme-btn" onClick={() => setTheme(NEXT[theme])} aria-label={`${LABEL[theme]}. Changer de thème`}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" />
      </svg>
      <span>{LABEL[theme].replace('Thème : ', '')}</span>
    </button>
  )
}
