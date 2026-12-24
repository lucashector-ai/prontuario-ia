'use client'
/**
 * Fila e salas: uma área só para quem atende, com
 *   • abas por posto (cada perfil vê as suas), com quantas pessoas esperam em cada uma, ao vivo
 *   • "Meu posto": a área abre direto onde a pessoa trabalha
 *   • tela cheia (tecla F) para o computador do balcão ou do consultório
 * As abas Recepção, Triagem e Consultório são as telas de antes (os endereços antigos redirecionam).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Maximize2, Minimize2, Pin } from '@/components/icones'
import { Button } from '@/components/ui'
import { useFila } from '@/lib/atendimento/useFila'
import { useChatNaoLidas } from '@/components/shell/useChatNaoLidas'
import { tituloDaRota, useAcoesDoCabecalho, useHeaderInfo, useRegistrarAcoes } from '@/components/shell/header-context'
import { ehAtendente } from '@/lib/sessao'
import { CHAVE_POSTO, PERFIS_DO_POSTO, perfilAtual, type Perfil, type Posto } from '@/lib/atendimento/posto'
import { ehDemo } from '@/lib/demo'

const ABAS: { id: Posto; label: string; href: string }[] = [
  { id: 'agora', label: 'Agora', href: '/atendimento/agora' },
  { id: 'recepcao', label: 'Recepção', href: '/atendimento/recepcao' },
  { id: 'triagem', label: 'Triagem', href: '/atendimento/triagem' },
  { id: 'consultorio', label: 'Consultório', href: '/atendimento/consultorio' },
  { id: 'saidas', label: 'Saídas e retornos', href: '/atendimento/saidas' },
  { id: 'telas', label: 'TV e totem', href: '/atendimento/telas' },
]
const n = (q: number, um: string, varios: string) => q ? `${q} ${q === 1 ? um : varios}` : null

export default function AtendimentoLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [perfil, setPerfil] = useState<Perfil>('gestor')
  const [posto, setPosto] = useState<Posto | null>(null)
  const [telaCheia, setTelaCheia] = useState(false)
  const [demo, setDemo] = useState('')
  const { fila } = useFila(null)
  const mensagens = useChatNaoLidas()

  useEffect(() => {
    if (ehAtendente()) { router.replace('/chat'); return }
    setPerfil(perfilAtual())
    try { setPosto((localStorage.getItem(CHAVE_POSTO) as Posto) || null) } catch {}
    setDemo(ehDemo() ? '?demo=1' : '')
  }, [router])

  // Tela cheia: a área cobre o menu e o cabeçalho; F liga e desliga, Esc sai.
  // Quem entra em tela cheia é a página inteira, para avisos, janelas e ficha continuarem aparecendo por cima.
  useEffect(() => {
    const sync = () => setTelaCheia(document.fullscreenElement === document.documentElement)
    const onKey = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement
      if (alvo?.closest('input, textarea, select, [contenteditable="true"], [role=dialog]')) return
      if ((e.key === 'f' || e.key === 'F') && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); alternarTelaCheia() }
    }
    document.addEventListener('fullscreenchange', sync)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('fullscreenchange', sync); window.removeEventListener('keydown', onKey)
      if (document.fullscreenElement === document.documentElement) document.exitFullscreen().catch(() => {})
    }
  }, [])

  function alternarTelaCheia() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }

  const abaAtual = ABAS.find(a => pathname.startsWith(a.href))?.id
  function fixarPosto() {
    if (!abaAtual) return
    const novo = posto === abaAtual ? null : abaAtual
    setPosto(novo)
    try { novo ? localStorage.setItem(CHAVE_POSTO, novo) : localStorage.removeItem(CHAVE_POSTO) } catch {}
  }

  // Quantos esperam em cada aba. `detalhe` explica o número para quem passa o mouse ou usa leitor de tela.
  const contas = useMemo(() => {
    const out: Partial<Record<Posto, { total: number; detalhe: string; urgentes?: number }>> = {}
    if (!fila) return out
    const at = fila.atendimentos
    const triagem = at.filter(a => a.status === 'aguardando_triagem' || a.status === 'em_triagem')
    const espera = at.filter(a => a.status === 'aguardando' || a.status === 'chamado')
    const urgentes = triagem.filter(a => a.risco === 'vermelho' || a.risco === 'laranja').length
    const atrasados = fila.esperados.filter(e => new Date(e.data_hora).getTime() < Date.now() - 15 * 60e3).length
    const balcao = (fila.balcao || []).length, saidas = (fila.saidas || []).length
    const junta = (...x: (string | null)[]) => x.filter(Boolean).join(', ')
    out.recepcao = { total: fila.esperados.length + balcao, detalhe: junta(n(fila.esperados.length, 'a chegar', 'a chegar'), n(atrasados, 'atrasado', 'atrasados'), n(balcao, 'senha no balcão', 'senhas no balcão')) }
    out.triagem = { total: triagem.length, detalhe: junta(n(triagem.length, 'na triagem', 'na triagem'), n(urgentes, 'urgente', 'urgentes')), urgentes }
    out.consultorio = { total: espera.length, detalhe: junta(n(espera.length, 'esperando o médico', 'esperando o médico'), n(at.filter(a => a.status === 'em_atendimento').length, 'em consulta', 'em consulta')) }
    out.saidas = { total: saidas, detalhe: junta(n(saidas, 'saída para resolver', 'saídas para resolver')) }
    return out
  }, [fila])

  // Triagem, TV e totem são opcionais: a aba só aparece se a clínica usa (ou se ainda há gente nela)
  const pecas = fila?.pecas
  const abas = ABAS.filter(a => PERFIS_DO_POSTO[a.id].includes(perfil) && (a.id === abaAtual
    || (a.id === 'triagem' ? pecas?.triagem || !!contas.triagem?.total : a.id === 'telas' ? pecas?.tv || pecas?.totem : true)))

  return (
    <div className="atd" data-cheia={telaCheia || undefined}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {telaCheia && <TopoTelaCheia />}
      <div className="atd-topo">
        <nav className="atd-abas" aria-label="Postos do atendimento">
          {abas.map(a => {
            const c = contas[a.id]
            return (
              <Link key={a.id} href={a.href + demo} aria-current={abaAtual === a.id ? 'page' : undefined} title={c?.detalhe || undefined} aria-label={c?.detalhe ? `${a.label}: ${c.detalhe}` : a.label}>
                {a.label}
                {!!c?.total && <span className="n">{c.total}</span>}
                {!!c?.urgentes && <span className="urgente"><i />{n(c.urgentes, 'urgente', 'urgentes')}</span>}
                {posto === a.id && <Pin size={13} aria-label="Meu posto" />}
              </Link>
            )
          })}
          {telaCheia && perfil !== 'enfermagem' && <Link href={'/chat' + demo}>Mensagens{mensagens > 0 && <span className="n">{mensagens > 99 ? '99+' : mensagens}</span>}</Link>}
        </nav>
        <div className="atd-topo-botoes">
          {abaAtual && (
            <Button variant="ghost" size="sm" icon={Pin} onClick={fixarPosto} aria-pressed={posto === abaAtual} aria-label={posto === abaAtual ? 'Meu posto. Clique para desfazer' : 'Fixar como meu posto'}
              title={posto === abaAtual ? 'Esta aba abre primeiro quando você entra. Clique para desfazer.' : 'Abrir sempre nesta aba'}><span className="atd-rotulo">{posto === abaAtual ? 'Meu posto' : 'Fixar como meu posto'}</span></Button>
          )}
          <Button variant="ghost" size="sm" icon={telaCheia ? Minimize2 : Maximize2} onClick={alternarTelaCheia} aria-label={telaCheia ? 'Sair da tela cheia' : 'Tela cheia'} title="Tela cheia (tecla F)"><span className="atd-rotulo">{telaCheia ? 'Sair da tela cheia' : 'Tela cheia'}</span></Button>
        </div>
      </div>
      {children}
    </div>
  )
}

/** Em tela cheia o cabeçalho do app some: título e botões da página passam a morar aqui. */
function TopoTelaCheia() {
  const pathname = usePathname()
  const info = useHeaderInfo() || tituloDaRota(pathname)
  const registrar = useRegistrarAcoes()
  const doApp = useRef(useAcoesDoCabecalho())
  const lugar = useCallback((el: HTMLElement | null) => registrar(el || doApp.current), [registrar])
  return (
    <header className="atd-cheia-topo">
      <h1>{info.titulo}</h1>
      <span className="atd-apoio" style={{ flex: 1, minWidth: 0 }}>{info.descricao}</span>
      <div ref={lugar} className="c360-acoes" style={{ display: 'flex', gap: 8 }} />
    </header>
  )
}

// Classes `atd-*`: usadas pelas abas desta área e por components/atendimento/blocos.tsx
const CSS = `
.atd { min-height: 100%; }
.atd[data-cheia] { position: fixed; inset: 0; z-index: 70; overflow-y: auto; background: var(--fundo-solido); }
.atd-cheia-topo { display: flex; align-items: center; gap: 12px; min-height: 60px; padding: 0 20px 0 24px; background: #fff; border-bottom: 1px solid var(--linha); }
.atd-cheia-topo h1 { margin: 0; font-size: 17px; font-weight: 600; letter-spacing: -.022em; white-space: nowrap; }
.atd-topo { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px 0 24px; }
.atd-topo-botoes { display: flex; gap: 4px; flex: none; }
.atd-abas { display: flex; gap: 2px; padding: 2px; min-width: 0; background: var(--apagado); border-radius: 10px; overflow-x: auto; scrollbar-width: none; }
.atd-abas::-webkit-scrollbar { display: none; }
.atd-abas a { display: flex; align-items: center; gap: 7px; flex: none; height: 30px; padding: 0 12px; border-radius: 8px; font-size: 13px; font-weight: 500; color: var(--texto-2); text-decoration: none; white-space: nowrap; transition: background-color .2s, color .2s; }
.atd-abas a:hover { color: var(--texto); }
.atd-abas a:focus-visible { outline-offset: -2px; }
.atd-abas a[aria-current] { background: #fff; color: var(--texto); box-shadow: 0 1px 3px rgba(0,0,0,.07), 0 0 0 1px rgba(0,0,0,.045); }
.atd-abas .n, .atd-conta { font-weight: 400; color: var(--texto-3); font-variant-numeric: tabular-nums; }
.atd-abas .urgente { display: inline-flex; align-items: center; gap: 6px; color: var(--erro); }
.atd-abas .urgente i { width: 6px; height: 6px; border-radius: 50%; background: var(--erro-ponto); }
.atd-conta { font-size: 13.5px; margin-left: 4px; }
.atd-nome { font-size: 13.5px; font-weight: 500; color: var(--texto); min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.atd-apoio { font-size: 13px; color: var(--texto-3); }
.atd-entre { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-width: 0; }
.atd-secao { padding: 12px 20px 4px; font-size: 13px; color: var(--texto-3); }
.atd-paciente { border: 0; background: none; padding: 0; font: inherit; color: inherit; text-align: left; cursor: pointer; border-radius: 6px; }
.atd-paciente:hover { text-decoration: underline; text-underline-offset: 3px; }
.atd-link { border: 0; background: none; padding: 4px 2px; font: inherit; font-size: 13px; font-weight: 500; color: var(--azul-texto); text-decoration: none; cursor: pointer; border-radius: 6px; white-space: nowrap; }
.atd-link:hover { text-decoration: underline; text-underline-offset: 3px; }
.atd-acao { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 30px; padding: 0 11px; border: 0; border-radius: 8px; background: var(--azul-suave); color: var(--azul-texto); font: inherit; font-size: 13px; font-weight: 500; white-space: nowrap; cursor: pointer; text-decoration: none; transition: background-color .2s; }
.atd-acao:hover:not(:disabled) { background: #E1E9FA; } .atd-acao:disabled { opacity: .5; cursor: not-allowed; }
.atd-salas { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px 40px; padding: 14px 20px !important; }
.atd-sala { min-width: 0; } .atd-sala .atd-nome, .atd-sala .atd-apoio { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .atd-sala .atd-apoio { margin-top: 3px; }
.atd-pagina { display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; align-content: start; }
.atd-duas { display: grid; grid-template-columns: minmax(0,1fr) 312px; gap: 16px; align-items: start; }
.atd-coluna { display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; min-width: 0; }
.atd-numeros { display: flex; justify-content: space-between; gap: 12px; }
.atd-numeros b { display: block; font-size: 21px; font-weight: 600; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.atd-numeros span { display: block; margin-top: 2px; font-size: 12.5px; color: var(--texto-3); }
@media (max-width: 1240px) { .atd-rotulo { display: none; } }
@media (max-width: 1100px) { .atd-duas { grid-template-columns: minmax(0,1fr); } }
@media (max-width: 860px) { .atd-abas a { height: 36px; } .atd-acao { height: 40px; padding: 0 14px; } }
@media (max-width: 759px) { .atd-topo { padding: 12px 16px 0; } .atd-topo-botoes { display: none; } .atd-so-largo { display: none !important; } }
`
