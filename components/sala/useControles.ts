import { useCallback, useEffect, useRef, useState } from 'react'

const ESPERA_MS = 3000

/**
 * Controles que somem depois de 3 segundos parados e voltam com mouse, toque ou teclado.
 * Não somem com o foco do teclado neles, com o mouse em cima nem para quem pediu menos movimento.
 */
export function useControles(podeSumir: boolean) {
  const [visivel, setVisivel] = useState(true)
  const ref = useRef<HTMLDivElement>(null)
  const relogio = useRef<ReturnType<typeof setTimeout>>()

  const mostrar = useCallback(() => {
    setVisivel(true)
    clearTimeout(relogio.current)
    if (!podeSumir || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const tentar = () => {
      const el = ref.current, foco = document.activeElement
      const comFoco = !!el && !!foco && el.contains(foco) && foco.matches(':focus-visible')
      const comMouse = !!el && matchMedia('(hover: hover)').matches && el.matches(':hover')
      if (comFoco || comMouse) relogio.current = setTimeout(tentar, ESPERA_MS)
      else setVisivel(false)
    }
    relogio.current = setTimeout(tentar, ESPERA_MS)
  }, [podeSumir])

  useEffect(() => {
    mostrar()
    const eventos = ['pointermove', 'pointerdown', 'keydown', 'focusin'] as const
    eventos.forEach(e => window.addEventListener(e, mostrar))
    return () => { clearTimeout(relogio.current); eventos.forEach(e => window.removeEventListener(e, mostrar)) }
  }, [mostrar])

  return { visivel, ref, mostrar }
}
