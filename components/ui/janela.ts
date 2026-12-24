'use client'
import { useEffect, useRef, useState } from 'react'

/** Janelas abertas, da mais antiga para a de cima (modal, gaveta, busca e confirmação). */
const abertas: symbol[] = []

/** Esc fecha só a janela de cima; o foco entra na janela e volta para onde estava. */
export function useJanela(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  // Lido antes de a janela aparecer: um campo com autoFocus já teria tomado o foco
  const [antes] = useState(() => typeof document === 'undefined' ? null : document.activeElement as HTMLElement | null)
  const fechar = useRef(onClose); fechar.current = onClose
  useEffect(() => {
    const id = Symbol(); abertas.push(id)
    if (ref.current && !ref.current.contains(document.activeElement)) ref.current.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || abertas[abertas.length - 1] !== id) return
      e.preventDefault(); fechar.current()
    }
    window.addEventListener('keydown', onKey)
    return () => { abertas.splice(abertas.indexOf(id), 1); window.removeEventListener('keydown', onKey); antes?.focus?.({ preventScroll: true }) }
  }, [antes])
  return ref
}
