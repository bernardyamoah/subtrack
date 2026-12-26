import { useEffect } from 'react'

/**
 * Plays each [data-move] part once as it scrolls into view. Only parts still below the screen are
 * hidden, and only from here, so the page is complete without this code.
 */
export function useMotion() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // The margin is fixed: a share of the height would be deeper than the page's end on a very tall screen
    const seen = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue
        target.setAttribute('data-move', 'go')
        seen.unobserve(target)
      }
    }, { rootMargin: '0px 0px -140px 0px' })
    const below = [...document.querySelectorAll('[data-move=""]')].filter((el) => el.getBoundingClientRect().top > innerHeight)
    for (const el of below) {
      el.setAttribute('data-move', 'wait')
      seen.observe(el)
    }
    return () => {
      seen.disconnect()
      for (const el of below) if (el.getAttribute('data-move') === 'wait') el.setAttribute('data-move', '')
    }
  }, [])
}
