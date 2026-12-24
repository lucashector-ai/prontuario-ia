import { useEffect, type RefObject } from 'react'
import s from './site.module.css'

/**
 * Movimento do site: luz que segue o mouse, inclinação das fotos e entrada ao rolar.
 * Nada fica escondido até a pessoa rolar a página, e tudo para com "movimento reduzido".
 */
export function useMovimento(ref: RefObject<HTMLElement>) {
  useEffect(() => {
    const raiz = ref.current
    if (!raiz || matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const alvo = (e: Event, seletor: string) => {
      const el = (e.target as Element | null)?.closest?.(seletor) as HTMLElement | null
      return el && raiz.contains(el) ? el : null
    }
    const mover = (e: PointerEvent) => {
      const el = alvo(e, `.${s.luzCartao},.${s.foto},.${s.palco}`)
      if (!el) return
      const b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height
      el.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--my', (y * 100).toFixed(1) + '%')
      el.style.setProperty('--dx', (x - 0.5).toFixed(3)); el.style.setProperty('--dy', (y - 0.5).toFixed(3))
    }
    const sair = (e: PointerEvent) => {
      const el = alvo(e, `.${s.foto},.${s.palco}`)
      if (el && !(e.relatedTarget instanceof Node && el.contains(e.relatedTarget))) { el.style.setProperty('--dx', '0'); el.style.setProperty('--dy', '0') }
    }
    const obs = new IntersectionObserver(l => l.forEach(i => {
      if (!i.isIntersecting) return
      obs.unobserve(i.target)
      if (i.target.classList.contains(s.espera)) { i.target.classList.remove(s.espera); i.target.classList.add(s.visivel) }
    }), { threshold: 0.12 })
    const rolar = () => {
      document.removeEventListener('scroll', rolar, true)
      raiz.querySelectorAll(`.${s.entra}`).forEach(el => {
        if (el.getBoundingClientRect().top > innerHeight * 0.92) el.classList.add(s.espera)
        obs.observe(el)
      })
    }
    document.addEventListener('scroll', rolar, true)
    raiz.addEventListener('pointermove', mover, { passive: true })
    raiz.addEventListener('pointerout', sair, { passive: true })
    return () => {
      obs.disconnect(); document.removeEventListener('scroll', rolar, true)
      raiz.removeEventListener('pointermove', mover); raiz.removeEventListener('pointerout', sair)
      raiz.querySelectorAll(`.${s.espera}`).forEach(el => el.classList.remove(s.espera))
    }
  }, [ref])
}
