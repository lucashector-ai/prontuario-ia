'use client'
/**
 * Modo azul: telas de um momento só (entrar, primeiro acesso, ouvir a consulta, chamada de vídeo, totem, TV).
 * Regras em design/clinical360/DESIGN.md: uma coisa por tela, texto grande e branco, uma ação branca (principal).
 * O estilo mora no fim de app/globals.css (classes .az-*).
 */
import Link from 'next/link'
import { forwardRef, useEffect, useId, useRef, useState } from 'react'
import type { LucideIcon } from '@/components/icones'
import { ArrowRight, ChevronRight, CircleAlert, CircleCheck, Eye, EyeOff } from '@/components/icones'

type Comp = 'dividida' | 'aovivo' | 'vertical' | 'livre'

/** Fundo, margens, topo e rodapé. `dividida`: título à esquerda e ação à direita. `aovivo`: tudo em uma coluna larga. `vertical`: totem e celular. */
export function TelaAzul({ children, topo, logoParaSite, direita, rodape, composicao = 'dividida', style }: {
  children: React.ReactNode
  topo?: React.ReactNode          // no lugar do logo (ex.: paciente em atendimento)
  logoParaSite?: boolean          // telas de entrada: o logo leva ao site. Nunca em totem, TV ou tela de paciente
  direita?: React.ReactNode       // canto superior direito
  rodape?: React.ReactNode
  composicao?: Comp
  style?: React.CSSProperties
}) {
  return (
    <div className={`az az-${composicao}`} style={style}>
      <header className="az-topo">{topo ?? (logoParaSite ? <Link href="/" className="az-logo" aria-label="Clinical 360, ir para o site"><LogoAzul /></Link> : <LogoAzul />)}{direita}</header>
      <main className="az-corpo">{children}</main>
      {rodape && <footer className="az-rodape">{rodape}</footer>}
    </div>
  )
}

export function LogoAzul({ altura = 27 }: { altura?: number }) {
  return <img src="/logo-branco.svg" alt="Clinical 360" height={altura} style={{ display: 'block', height: altura, width: 'auto' }} />
}

/** Título gigante e, se precisar, uma frase de apoio. */
export function TituloAzul({ children, apoio, destaque, extra, largura = '9.5em' }: {
  children: React.ReactNode; apoio?: React.ReactNode; destaque?: boolean; extra?: React.ReactNode; largura?: string
}) {
  return (
    <div className="az-lado az-entra">
      <h1 className={`az-titulo${destaque ? ' az-destaque' : ''}`} style={{ maxWidth: largura }}>{children}</h1>
      {apoio && <div className="az-apoio">{apoio}</div>}
      {extra}
    </div>
  )
}

/** Coluna de ações da composição dividida. */
export function ColunaAzul({ children, larga, onSubmit }: { children: React.ReactNode; larga?: boolean; onSubmit?: (e: React.FormEvent) => void }) {
  const cls = `az-coluna${larga ? ' az-larga' : ''}`
  return onSubmit ? <form className={cls} onSubmit={onSubmit} noValidate>{children}</form> : <div className={cls}>{children}</div>
}

/** Número enorme: cronômetro, senha, hora. O leitor de tela não lê a cada segundo. */
export function NumeroAzul({ children, rotulo, mudo }: { children: React.ReactNode; rotulo?: React.ReactNode; mudo?: boolean }) {
  return (
    <div>
      {rotulo && <div style={{ fontSize: 18 }} aria-live="polite">{rotulo}</div>}
      <div className="az-numero" role={mudo ? 'timer' : undefined} aria-live={mudo ? 'off' : undefined}>{children}</div>
    </div>
  )
}

/** Escolha grande. `principal` = branca (uma por tela). */
export function OpcaoAzul({ icone: I, titulo, apoio, principal, feito, href, onClick, disabled, seta = true, pressionado }: {
  icone?: LucideIcon; titulo: React.ReactNode; apoio?: React.ReactNode; principal?: boolean; feito?: boolean
  href?: string; onClick?: () => void; disabled?: boolean; seta?: boolean; pressionado?: boolean
}) {
  const cls = `az-opcao az-entra${principal || pressionado ? ' az-principal' : ''}`
  const Icone = feito ? CircleCheck : I
  const miolo = (
    <>
      {Icone && <Icone size={27} aria-label={feito ? 'Pronto' : undefined} aria-hidden={feito ? undefined : true} />}
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="az-opcao-titulo">{titulo}</span>
        {apoio && <span className="az-opcao-apoio">{apoio}</span>}
      </span>
      {seta && <ChevronRight size={18} aria-hidden />}
    </>
  )
  if (href && !disabled) return <Link href={href} className={cls} onClick={onClick}>{miolo}</Link>
  return <button type="button" className={cls} onClick={onClick} disabled={disabled} aria-pressed={pressionado}>{miolo}</button>
}

type CampoProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> & { rotulo: string; claro?: boolean; erro?: boolean }
/** Campo de 64px. `claro` = branco (o primeiro da tela). Senha ganha o botão de mostrar. */
export const CampoAzul = forwardRef<HTMLInputElement, CampoProps>(function CampoAzul({ rotulo, claro, erro, type, className, ...p }, ref) {
  const [ver, setVer] = useState(false)
  const id = useId()
  const senha = type === 'password'
  return (
    <div className="az-campo-caixa az-entra">
      <input ref={ref} id={p.id || id} aria-label={rotulo} placeholder={rotulo} aria-invalid={erro || undefined} {...p}
        type={senha && ver ? 'text' : type} className={`az-campo${claro ? ' az-claro' : ''} ${className || ''}`} style={{ paddingRight: senha ? 60 : undefined, ...p.style }} />
      {senha && (
        <button type="button" className={`az-ver${claro ? ' az-claro' : ''}`} onClick={() => setVer(v => !v)} aria-label={ver ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={ver}>
          {ver ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      )}
    </div>
  )
})

/** Botão de 64px. `escura` nos formulários de entrada, `branca` para a ação principal, `translucida` para a segunda. */
export function AcaoAzul({ children, tom = 'escura', icone: I, seta, href, larga = tom === 'escura', carregando, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  tom?: 'escura' | 'branca' | 'translucida'; icone?: LucideIcon; seta?: boolean; href?: string; larga?: boolean; carregando?: boolean
}) {
  const cls = `az-acao az-${tom}${larga ? ' az-toda' : ''} ${p.className || ''}`
  const miolo = <>{I && <I size={22} aria-hidden />}<span>{children}</span>{(seta ?? tom === 'escura') && <ArrowRight size={20} aria-hidden style={{ marginLeft: larga ? 'auto' : undefined }} />}</>
  if (href) return <Link href={href} className={cls} style={p.style}>{miolo}</Link>
  return <button type="button" {...p} className={cls} disabled={p.disabled || carregando} aria-busy={carregando || undefined}>{miolo}</button>
}

/** Ação discreta: "Fazer depois", "Voltar", "Esqueci a senha". */
export function LinkAzul({ children, href, forte, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { href?: string; forte?: boolean }) {
  const cls = `az-link${forte ? ' az-forte' : ''}`
  return href ? <Link href={href} className={cls} style={p.style}>{children}</Link> : <button type="button" {...p} className={cls}>{children}</button>
}

export function ProgressoAzul({ feitos, total, rotulo, largura = 280 }: { feitos: number; total: number; rotulo?: React.ReactNode; largura?: number | string }) {
  return (
    <div style={{ width: largura, maxWidth: '100%' }}>
      {rotulo && <div style={{ marginBottom: 14, fontSize: 17 }}>{rotulo}</div>}
      <div className="az-trilho" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={feitos} aria-label="Progresso">
        <div style={{ width: `${total ? Math.min(100, (feitos / total) * 100) : 0}%` }} />
      </div>
    </div>
  )
}

/** Erro ou aviso no azul: cartão branco com ícone e texto (nunca só cor). */
export function AvisoAzul({ children, tom = 'erro' }: { children: React.ReactNode; tom?: 'erro' | 'ok' }) {
  const I = tom === 'erro' ? CircleAlert : CircleCheck
  return <div role={tom === 'erro' ? 'alert' : 'status'} className="az-aviso"><I size={20} color={tom === 'erro' ? '#B93127' : '#177245'} style={{ flexShrink: 0, marginTop: 1 }} aria-hidden /><span>{children}</span></div>
}

const ALTURAS = [14, 26, 40, 58, 34, 22, 48, 76, 52, 30, 18, 44, 68, 92, 60, 36, 24, 50, 80, 108, 72, 42, 28, 56, 88, 120, 84, 52, 32, 62, 96, 70, 40, 26, 54, 86, 112, 74, 46, 30, 20, 48, 72, 98, 64, 38, 24, 36, 58, 34, 22, 44, 30, 20, 16, 12]
/** Onda da voz. Com `nivel` (0 a 1, vindo do microfone) as barras seguem o som; sem ele, movem devagar enquanto `ativa`. */
export function OndaDeVoz({ ativa, nivel, altura = 124 }: { ativa: boolean; nivel?: () => number; altura?: number }) {
  const raiz = useRef<HTMLDivElement>(null)
  const lerNivel = useRef(nivel); lerNivel.current = nivel
  const temNivel = !!nivel
  useEffect(() => {
    if (!ativa || !temNivel || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let q = 0, suave = 0
    const anda = () => {
      suave += ((lerNivel.current?.() ?? 0) - suave) * 0.25
      if (raiz.current) raiz.current.style.setProperty('--nivel', String(0.18 + Math.min(1, suave) * 0.82))
      q = requestAnimationFrame(anda)
    }
    q = requestAnimationFrame(anda)
    return () => cancelAnimationFrame(q)
  }, [ativa, temNivel])
  return (
    <div ref={raiz} aria-hidden className={`az-onda${ativa ? temNivel ? ' az-som' : ' az-ativa' : ''}`} style={{ height: altura }}>
      {ALTURAS.map((h, i) => <span key={i} style={{ height: `${(h / 120) * 100}%`, opacity: 0.4 + (h / 120) * 0.6, animationDelay: `${(i % 9) * -0.17}s` }} />)}
    </div>
  )
}

/** Botão redondo da chamada de vídeo. */
export function ControleDeChamada({ icone: I, rotulo, ligado = true, encerrar, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  icone: LucideIcon; rotulo: string; ligado?: boolean; encerrar?: boolean
}) {
  return (
    <button type="button" title={rotulo} aria-label={rotulo} {...p} className={`az-controle${encerrar ? ' az-encerrar' : ligado ? '' : ' az-desligado'}`}>
      <I size={24} aria-hidden />
    </button>
  )
}

/** Saudação pela hora local. Vazia no servidor para não divergir na hidratação. */
export function useSaudacao() {
  const [s, setS] = useState('')
  useEffect(() => { const h = new Date().getHours(); setS(h < 5 || h >= 18 ? 'Boa noite.' : h < 12 ? 'Bom dia.' : 'Boa tarde.') }, [])
  return s
}

/** Regras da senha em uma linha, para as telas azuis. */
export function RegrasDaSenha({ senha }: { senha: string }) {
  const regras: [string, boolean][] = [['8 caracteres', senha.length >= 8], ['letra maiúscula', /[A-Z]/.test(senha)], ['letra minúscula', /[a-z]/.test(senha)], ['número', /[0-9]/.test(senha)]]
  return (
    <ul className="az-regras" aria-label="A senha precisa ter">
      {regras.map(([t, ok]) => <li key={t} style={{ opacity: ok ? 1 : 0.86 }}>{ok ? <CircleCheck size={16} aria-label="Pronto:" /> : <span className="az-bolinha" aria-hidden />}{t}</li>)}
    </ul>
  )
}
