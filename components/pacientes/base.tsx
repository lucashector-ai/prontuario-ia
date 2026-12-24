'use client'
/**
 * Peças comuns das telas de pacientes e gestão clínica (pacientes, exames, retornos, orçamentos,
 * formulários e estoque): a tabela em card, a paginação, os pares rótulo e valor e a grade com coluna lateral.
 */
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Ellipsis, type LucideIcon } from '@/components/icones'
import { Button, IconButton } from '@/components/ui'

export function EstiloGestao() { return <style dangerouslySetInnerHTML={{ __html: CSS }} /> }

/** Anterior e próxima, com "1 a 10 de 28" à esquerda. Some quando tudo cabe em uma página. */
export function Paginacao({ pagina, porPagina, total, onMudar }: { pagina: number; porPagina: number; total: number; onMudar: (p: number) => void }) {
  const paginas = Math.max(1, Math.ceil(total / porPagina))
  if (!total) return null
  const ini = (pagina - 1) * porPagina + 1
  return (
    <div className="gc-rodape">
      <span aria-live="polite">{ini} a {Math.min(total, ini + porPagina - 1)} de {total}</span>
      {paginas > 1 && (
        <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
          <span>Página {pagina} de {paginas}</span>
          <IconButton icon={ChevronLeft} variant="outline" disabled={pagina <= 1} onClick={() => onMudar(pagina - 1)} aria-label="Página anterior" style={pagina <= 1 ? { opacity: .4, cursor: 'default' } : undefined} />
          <IconButton icon={ChevronRight} variant="outline" disabled={pagina >= paginas} onClick={() => onMudar(pagina + 1)} aria-label="Próxima página" style={pagina >= paginas ? { opacity: .4, cursor: 'default' } : undefined} />
        </span>
      )}
    </div>
  )
}

/** Botão que abre um painel logo abaixo. Fecha com Esc, clique fora ou quando o conteúdo chama fechar(). */
export function Suspenso({ rotulo, icone, texto, largura = 260, children }: { rotulo: string; icone: LucideIcon; texto?: string; largura?: number; children: (fechar: () => void) => React.ReactNode }) {
  const [aberto, setAberto] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAberto(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); ref.current?.querySelector('button')?.focus() } }
    document.addEventListener('mousedown', fora); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc) }
  }, [aberto])
  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex' }}>
      {texto ? <Button variant="secondary" icon={icone} aria-expanded={aberto} aria-label={rotulo} onClick={() => setAberto(v => !v)}>{texto}</Button>
        : <IconButton icon={icone} variant="outline" aria-expanded={aberto} aria-label={rotulo} title={rotulo} onClick={() => setAberto(v => !v)} />}
      {aberto && <div className="gc-suspenso" style={{ width: largura }}>{children(() => setAberto(false))}</div>}
    </span>
  )
}

export function ItemSuspenso({ icone: I, children, onClick }: { icone?: LucideIcon; children: React.ReactNode; onClick: () => void }) {
  return <button type="button" className="gc-item" onClick={onClick}>{I && <I size={17} color="var(--icone)" aria-hidden />}{children}</button>
}

/** Menu "Mais ações" de uma linha de tabela. Fica fixo na janela para a rolagem da tabela não cortar. */
export function MenuLinha({ rotulo, disabled, children }: { rotulo: string; disabled?: boolean; children: React.ReactNode }) {
  const [lugar, setLugar] = useState<{ top?: number; bottom?: number; right: number } | null>(null)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!lugar) return
    const fora = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setLugar(null) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setLugar(null); ref.current?.querySelector('button')?.focus() } }
    const fechar = () => setLugar(null)
    document.addEventListener('mousedown', fora); document.addEventListener('keydown', esc)
    window.addEventListener('scroll', fechar, true); window.addEventListener('resize', fechar)
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc); window.removeEventListener('scroll', fechar, true); window.removeEventListener('resize', fechar) }
  }, [lugar])
  const abrir = () => {
    if (lugar) { setLugar(null); return }
    const r = ref.current!.getBoundingClientRect(), right = Math.max(12, window.innerWidth - r.right)
    setLugar(r.bottom > window.innerHeight - 260 ? { bottom: window.innerHeight - r.top + 6, right } : { top: r.bottom + 6, right })
  }
  return (
    <span ref={ref} style={{ display: 'inline-flex' }}>
      <IconButton icon={Ellipsis} size={34} disabled={disabled} aria-expanded={!!lugar} aria-label={rotulo} title="Mais ações" onClick={abrir} />
      {lugar && <div className="gc-suspenso" style={{ position: 'fixed', left: 'auto', width: 230, top: 'auto', ...lugar }} onClick={() => setLugar(null)}>{children}</div>}
    </span>
  )
}

/** Pares rótulo e valor, um por linha. Linhas sem valor não aparecem. */
export function Pares({ itens }: { itens: [string, React.ReactNode][] }) {
  return <dl className="gc-pares">{itens.filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false).map(([r, v]) => <div key={r}><dt>{r}</dt><dd>{v}</dd></div>)}</dl>
}

/** Número com rótulo embaixo, sem ícone nem cor de fundo. */
export function Numeros({ itens }: { itens: { valor: React.ReactNode; rotulo: string; nota?: string }[] }) {
  return (
    <div className="gc-numeros">
      {itens.map(i => <div key={i.rotulo}><span className="rot">{i.rotulo}</span><b>{i.valor}</b>{i.nota && <span className="nota">{i.nota}</span>}</div>)}
    </div>
  )
}

export function Esqueleto({ linhas = 6 }: { linhas?: number }) {
  return <div style={{ padding: '4px 20px 20px', display: 'grid', gap: 12 }} aria-label="Carregando" role="status">{Array.from({ length: linhas }, (_, i) => <div key={i} className="c360-skel" style={{ height: 33, borderRadius: 10 }} />)}</div>
}

const CSS = `
.gc { display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; align-items: start; }
.gc-duas { display: grid; grid-template-columns: minmax(0,1fr) 312px; gap: 16px; align-items: start; }
.gc-coluna { display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; min-width: 0; }
.gc-h2 { margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -.01em; color: var(--texto); }
.gc-apoio { margin: 0; font-size: 13px; line-height: 1.5; color: var(--texto-2); }
.gc-link { display: inline-flex; align-items: center; border: 0; background: none; padding: 4px 2px; font: inherit; font-size: 13px; font-weight: 500; color: var(--azul-texto); cursor: pointer; border-radius: 6px; white-space: nowrap; text-decoration: none; }
.gc-link:hover { text-decoration: underline; text-underline-offset: 3px; }
.gc-link:disabled { opacity: .5; cursor: default; }
.gc-barra { display: flex; align-items: center; gap: 12px; padding: 12px 20px; flex-wrap: wrap; }
.gc-barra .busca { width: 260px; margin-left: auto; }
.gc-rolagem { padding: 0 12px 12px; overflow-x: auto; }
.gc-tabela { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 13.5px; font-variant-numeric: tabular-nums; }
.gc-tabela th { height: 34px; padding: 0 8px; text-align: left; font-weight: 400; font-size: 13px; color: var(--texto-2); background: var(--apagado); white-space: nowrap; }
.gc-tabela th:first-child { border-radius: 10px 0 0 10px; } .gc-tabela th:last-child { border-radius: 0 10px 10px 0; }
.gc-tabela td { height: 47px; padding: 0 8px; border-bottom: 1px solid var(--linha); color: var(--texto-2); white-space: nowrap; }
.gc-tabela tbody tr:last-child td { border-bottom: 0; }
.gc-tabela tbody tr:hover td { background: var(--passar); }
.gc-tabela [data-ativa] td { background: var(--azul-suave) !important; }
.gc-tabela .num { text-align: right; }
.gc-tabela .forte { color: var(--texto); font-weight: 500; }
.gc-tabela .corta { max-width: 260px; overflow: hidden; text-overflow: ellipsis; }
.gc-tabela .sub { display: block; font-size: 12.5px; font-weight: 400; color: var(--texto-3); white-space: normal; }
.gc-pessoa { display: inline-flex; align-items: center; gap: 10px; border: 0; background: none; padding: 0; font: inherit; font-weight: 500; color: var(--texto); cursor: pointer; text-align: left; border-radius: 8px; max-width: 100%; min-height: 32px; }
.gc-pessoa:hover .nome { text-decoration: underline; text-underline-offset: 3px; }
.gc-rodape { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 20px; border-top: 1px solid var(--linha); font-size: 13px; color: var(--texto-2); font-variant-numeric: tabular-nums; }
.gc-pares { margin: 0; display: grid; }
.gc-pares > div { display: flex; gap: 16px; justify-content: space-between; padding: 9px 0; border-bottom: 1px solid var(--linha); font-size: 13.5px; }
.gc-pares > div:last-child { border-bottom: 0; padding-bottom: 0; } .gc-pares > div:first-child { padding-top: 0; }
.gc-pares dt { color: var(--texto-2); flex-shrink: 0; } .gc-pares dd { margin: 0; text-align: right; font-weight: 500; overflow-wrap: anywhere; min-width: 0; color: var(--texto); }
.gc-numeros { display: grid; grid-template-columns: repeat(auto-fit,minmax(150px,1fr)); background: #fff; border: 1px solid var(--contorno); border-radius: 16px; padding: 16px 4px; }
.gc-numeros > div { padding: 0 16px; display: grid; gap: 2px; align-content: start; } .gc-numeros > div + div { border-left: 1px solid var(--linha); }
.gc-numeros b { font-size: 23px; font-weight: 600; letter-spacing: -.02em; font-variant-numeric: tabular-nums; color: var(--texto); }
.gc-numeros .rot { font-size: 13px; color: var(--texto-2); } .gc-numeros .nota { font-size: 12.5px; color: var(--texto-3); }
.gc-aviso { display: flex; gap: 10px; align-items: flex-start; padding: 12px 14px; border-radius: 12px; background: var(--atencao-fundo); color: var(--atencao); font-size: 13.5px; line-height: 1.5; }
.gc-acoes { display: flex; align-items: center; justify-content: flex-end; gap: 6px; }
.gc-erro { margin: 0; font-size: 13.5px; line-height: 1.5; color: var(--erro); }
.gc-opcao { display: flex; align-items: center; gap: 12px; width: 100%; box-sizing: border-box; padding: 14px 16px; border: 1px solid var(--contorno); border-radius: 12px; background: #fff; font: inherit; font-size: 14px; color: var(--texto); text-align: left; cursor: pointer; }
.gc-opcao:hover { background: var(--passar); } .gc-opcao[aria-pressed=true], .gc-opcao[data-ativa] { border-color: var(--azul); background: var(--azul-suave); }
.gc-filtros { flex: 1 1 auto; min-width: 0; overflow-x: auto; scrollbar-width: none; }
.gc-suspenso { position: absolute; top: calc(100% + 6px); right: 0; z-index: 60; max-width: calc(100vw - 32px); box-sizing: border-box; padding: 8px; background: #fff; border: 1px solid var(--contorno); border-radius: 14px; box-shadow: 0 12px 32px rgba(20,30,50,.14); }
.gc-item { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 40px; padding: 0 10px; border: 0; border-radius: 10px; background: none; font: inherit; font-size: 13.5px; color: var(--texto); text-align: left; cursor: pointer; } .gc-item:hover { background: var(--apagado); }
.gc .gc-so-celular { display: none; }
@media (max-width: 1100px) { .gc-duas { grid-template-columns: minmax(0,1fr); } .gc-lado { grid-template-columns: repeat(auto-fit,minmax(min(260px,100%),1fr)); } .gc-tabela .so-grande { display: none; } }
@media (max-width: 760px) {
  .gc-tabela .so-largo { display: none; } .gc-tabela td { height: 56px; white-space: normal; padding: 8px 6px; } .gc-tabela th { padding: 0 6px; } .gc-rolagem { padding: 0 8px 10px; } .gc-acoes { gap: 0; } .gc-duaslinhas { display: -webkit-box !important; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } .gc-tabela .corta { max-width: none; }
  .gc .gc-so-celular { display: block; } .gc-tabela .some-celular { display: none; } .gc-barra { padding: 12px 16px; } .gc-barra .busca { width: 100%; margin-left: 0; }
  .gc-numeros { grid-template-columns: 1fr 1fr; row-gap: 16px; } .gc-numeros > div:nth-child(odd) { border-left: 0; }
  .gc-link { min-height: 40px; padding: 4px 6px; } .gc-pessoa { min-height: 44px; }
}
`
