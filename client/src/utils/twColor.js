const cache = new Map()

export function getTailwindTextColor(className, fallback = 'currentColor') {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback

  const isDark = document.documentElement.classList.contains('dark')
  const cacheKey = `text:${isDark ? 'dark' : 'light'}:${className}`
  if (cache.has(cacheKey)) return cache.get(cacheKey)

  const el = document.createElement('span')
  el.className = className
  el.style.position = 'absolute'
  el.style.visibility = 'hidden'
  el.style.pointerEvents = 'none'
  el.style.top = '0'
  el.style.left = '0'

  document.body.appendChild(el)
  const color = window.getComputedStyle(el).color || fallback
  document.body.removeChild(el)

  cache.set(cacheKey, color)
  return color
}
