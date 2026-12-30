import { computed, onMounted, onUnmounted, ref } from 'vue'
import { wipeTheme, type ThemeOrigin } from '../utils/theme-wipe'

type ExplicitScheme = 'light' | 'dark'
const STORAGE_KEY = 'color-scheme'

function readStoredScheme(): ExplicitScheme | null {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY)
    return val === 'light' || val === 'dark' ? val : null
  } catch {
    return null
  }
}

function getSystemScheme(): ExplicitScheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function applyMetaScheme(scheme: ExplicitScheme | null): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
  if (meta) {
    meta.content = scheme ?? 'light dark'
  }
}

/**
 * Two-state color-scheme toggle aligned with Modern Web Guidance:
 * - Defaults to system preference (`light dark`) with zero stored override.
 * - Toggling pins the opposite of the currently rendered scheme.
 * - Toggling back to match system removes the stored override so OS sync resumes.
 */
export function useTheme() {
  const storedOverride = ref<ExplicitScheme | null>(null)
  const systemScheme = ref<ExplicitScheme>('light')

  const renderedScheme = computed<ExplicitScheme>(() => storedOverride.value ?? systemScheme.value)
  const isDark = computed(() => renderedScheme.value === 'dark')

  let mediaQuery: MediaQueryList | null = null

  function handleMediaChange(event: MediaQueryListEvent): void {
    // Do NOT delete storedOverride if OS happens to match it later
    systemScheme.value = event.matches ? 'dark' : 'light'
  }

  function handleStorage(event: StorageEvent): void {
    if (event.key !== STORAGE_KEY) return
    storedOverride.value = readStoredScheme()
    applyMetaScheme(storedOverride.value)
  }

  function toggleTheme(origin?: ThemeOrigin): void {
    const target: ExplicitScheme = renderedScheme.value === 'dark' ? 'light' : 'dark'
    const currentSystem = getSystemScheme()
    wipeTheme(() => {
      if (target === currentSystem) {
        storedOverride.value = null
        try {
          window.localStorage.removeItem(STORAGE_KEY)
        } catch {
          // Storage unavailable; apply in-memory anyway
        }
      } else {
        storedOverride.value = target
        try {
          window.localStorage.setItem(STORAGE_KEY, target)
        } catch {
          // Storage unavailable; apply in-memory anyway
        }
      }
      applyMetaScheme(storedOverride.value)
    }, origin)
  }

  onMounted(() => {
    systemScheme.value = getSystemScheme()
    storedOverride.value = readStoredScheme()
    applyMetaScheme(storedOverride.value)

    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    mediaQuery.addEventListener('change', handleMediaChange)
    window.addEventListener('storage', handleStorage)
  })

  onUnmounted(() => {
    mediaQuery?.removeEventListener('change', handleMediaChange)
    window.removeEventListener('storage', handleStorage)
  })

  return {
    renderedScheme,
    isDark,
    toggleTheme,
  }
}
