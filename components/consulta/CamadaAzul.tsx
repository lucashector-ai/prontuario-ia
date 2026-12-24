'use client'
/**
 * Tela azul por cima do app (consulta e ditado): cobre tudo, prende o foco e devolve ao fechar.
 * O Esc chama `onEsc`; quem usa decide (minimizar, confirmar). Nunca descarta gravação sozinha.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const FOCAVEIS = 'a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled)'

export function CamadaAzul({ rotulo, onEsc, children }: { rotulo: string; onEsc?: () => void; children: React.ReactNode }) {
  const [pronto, setPronto] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  const esc = useRef(onEsc); esc.current = onEsc

  useEffect(() => { setPronto(true) }, [])
  useEffect(() => {
    if (!pronto) return
    const antes = document.activeElement as HTMLElement | null
    const rolagem = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    caixa.current?.focus()
    const tecla = (e: KeyboardEvent) => {
      const c = caixa.current, foco = document.activeElement
      // Um diálogo aberto por cima (confirmação, modal) cuida das próprias teclas
      if (!c || (foco && foco !== document.body && !c.contains(foco))) return
      if (e.key === 'Escape') { if (!e.defaultPrevented) { e.preventDefault(); esc.current?.() } return }
      if (e.key !== 'Tab') return
      const itens = Array.from(c.querySelectorAll<HTMLElement>(FOCAVEIS)).filter(x => x.offsetParent !== null)
      if (!itens.length) { e.preventDefault(); return }
      const i = itens.indexOf(foco as HTMLElement)
      if (e.shiftKey ? i <= 0 : i === itens.length - 1 || i < 0) { e.preventDefault(); itens[e.shiftKey ? itens.length - 1 : 0].focus() }
    }
    document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('keydown', tecla); document.body.style.overflow = rolagem; if (antes?.isConnected) antes.focus() }
  }, [pronto])

  // Mudou de momento (ouvindo, escrevendo…): o leitor de tela recomeça pela tela nova
  useEffect(() => { if (caixa.current) { caixa.current.scrollTop = 0; caixa.current.focus() } }, [rotulo])

  if (!pronto) return null
  return createPortal(
    <div ref={caixa} role="dialog" aria-modal="true" aria-label={rotulo} tabIndex={-1} className="cz-camada">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {children}
    </div>, document.body)
}

const CSS = `
.cz-camada { position: fixed; inset: 0; z-index: 150; overflow-y: auto; background: var(--tela-azul); outline: 0; animation: cz-surge .3s var(--curva) both; }
@keyframes cz-surge { from { opacity: 0 } }
.cz-camada .az { padding-block: 32px; }
.cz-pessoa { display: flex; align-items: center; gap: 14px; min-width: 0; line-height: 1.3; }
.cz-pessoa b { display: block; font-weight: 500; font-size: 17px; overflow-wrap: anywhere; }
.cz-pessoa span { font-size: 15px; }
.cz-topo-acoes { display: flex; gap: 8px; flex-shrink: 0; }
.cz-topo-acoes .az-acao { height: 44px; padding: 0 16px; border-radius: 14px; font-size: 15px; gap: 10px; }
.cz-alergia { display: inline-flex; align-items: flex-start; gap: 10px; margin-top: 24px; padding: 12px 18px 12px 14px; border-radius: 14px; background: #fff; color: #A32A21; font-size: 18px; font-weight: 500; line-height: 1.35; }
.cz-frase { font-size: clamp(20px, 2vw, 26px); line-height: 1.35; letter-spacing: -.02em; max-width: 34em; margin: 28px 0 0; min-height: 1.35em; text-wrap: pretty; }
.cz-nota { font-size: 16px; margin: 14px 0 0; max-width: 40em; }
.cz-botoes { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 32px; }
.cz-marca { display: flex; align-items: flex-start; gap: 14px; padding: 4px 2px 14px; font-size: 16px; line-height: 1.45; cursor: pointer; }
.cz-marca input { width: 22px; height: 22px; margin: 1px 0 0; flex: none; accent-color: #1D2A44; cursor: pointer; }
.cz-partes { list-style: none; margin: 0; padding: 0; display: grid; gap: 18px; font-size: 19px; font-weight: 500; letter-spacing: -.02em; }
.cz-partes li { display: flex; align-items: center; gap: 16px; }
.cz-partes li[data-pronta="false"] { font-weight: 400; }
.cz-anda { height: 4px; border-radius: 2px; background: rgba(255,255,255,.22); overflow: hidden; margin-top: 32px; max-width: 420px; }
.cz-anda i { display: block; height: 100%; width: 30%; border-radius: 2px; background: #fff; animation: cz-anda 1.8s var(--curva) infinite alternate; }
@keyframes cz-anda { to { transform: translateX(233%) } }
@media (max-width: 640px) {
  .cz-camada .az { padding-block: 24px calc(24px + env(safe-area-inset-bottom, 0px)); }
  .cz-topo-acoes .az-acao span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .cz-topo-acoes .az-acao { width: 44px; padding: 0; justify-content: center; }
  .cz-botoes .az-acao { flex: 1 1 100%; justify-content: center; }
}
@media (prefers-reduced-motion: reduce) { .cz-camada { animation: none; } .cz-anda i { animation: none; width: 100%; opacity: .6; } }
`
