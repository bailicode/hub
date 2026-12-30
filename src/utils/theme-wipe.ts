export type ThemeOrigin = MouseEvent | Element | { x: number; y: number } | null | undefined

const WIPE_MS = 620
const VARS = [
  '--wipe-ms',
  '--wipe-x',
  '--wipe-y',
  '--wipe-ax',
  '--wipe-ay',
  '--wipe-bx',
  '--wipe-by',
] as const

let generation = 0

function centerOf(el: Element): { x: number; y: number } {
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

function originPoint(origin: ThemeOrigin): { x: number; y: number } {
  if (origin instanceof MouseEvent) {
    return origin.currentTarget instanceof Element
      ? centerOf(origin.currentTarget)
      : { x: origin.clientX, y: origin.clientY }
  }
  if (origin instanceof Element) return centerOf(origin)
  if (origin) return origin
  return { x: window.innerWidth, y: 0 }
}

export function calcWipeGeometry(
  pt: { x: number; y: number },
  w: number,
  h: number,
): { x: number; y: number; ax: number; ay: number; bx: number; by: number } {
  const x = pt.x < w / 2 ? 0 : w
  const y = pt.y < h / 2 ? 0 : h
  const leg = (w + h) * 1.02
  return {
    x,
    y,
    ax: x === 0 ? leg : -leg,
    ay: 0,
    bx: 0,
    by: y === 0 ? leg : -leg,
  }
}

export function wipeTheme(applySync: () => void, origin?: ThemeOrigin): void {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> }
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduced || typeof doc.startViewTransition !== 'function') {
    applySync()
    return
  }

  const g = calcWipeGeometry(originPoint(origin), window.innerWidth, window.innerHeight)
  const root = document.documentElement
  root.style.setProperty('--wipe-ms', `${WIPE_MS}ms`)
  root.style.setProperty('--wipe-x', `${g.x}px`)
  root.style.setProperty('--wipe-y', `${g.y}px`)
  root.style.setProperty('--wipe-ax', `${g.ax}px`)
  root.style.setProperty('--wipe-ay', `${g.ay}px`)
  root.style.setProperty('--wipe-bx', `${g.bx}px`)
  root.style.setProperty('--wipe-by', `${g.by}px`)

  const clear = () => VARS.forEach((v) => root.style.removeProperty(v))
  const mine = ++generation

  try {
    const vt = doc.startViewTransition.call(document, applySync)
    void vt.finished
      .catch(() => {
        // 连点中断属正常流程
      })
      .finally(() => {
        if (mine === generation) clear()
      })
  } catch {
    clear()
    applySync()
  }
}
