'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Topbar } from './Topbar'
import { Sidebar } from './Sidebar'
import { BottomNav } from './BottomNav'
import { HeaderProvider } from './shell/header-context'
import { AvisoConexao } from './shell/AvisoConexao'
import { BatimentoAutomacoes } from './shell/BatimentoAutomacoes'
import { AvisosAoVivo } from './shell/AvisosAoVivo'
import { FichaRapidaGlobal } from './paciente/FichaRapida'
import { TourGuiado } from './shell/TourGuiado'
import { PlanoCompleto } from './shell/PlanoCompleto'
import { usePlano } from '@/lib/usePlano'
import { recursoDaRota, recursoLiberado } from '@/lib/planos'
import { tokenSessao } from '@/lib/supabase'
import { irDepoisDeSair } from '@/lib/memed/modulo'
import { sairDaConta } from '@/lib/sessao'
import { tokens } from '@/lib/design-tokens'
import { ehDemo, protegerRedeNoDemo } from '@/lib/demo'
import { SeloDemo } from './shell/SeloDemo'
import { BuscaComandos } from './shell/BuscaComandos'
import { CascaConfiguracoes } from './shell/NavConfiguracoes'
import { ehConfiguracao } from './shell/menu'

const ROTAS_PUBLICAS = ['/login', '/bloqueada', '/login-atendente', '/cadastro', '/verificar-email', '/trocar-senha-obrigatoria', '/onboarding', '/forgot-password', '/reset-password', '/privacidade', '/termos', '/dev-login']
const PREFIXOS_PUBLICOS = ['/p/', '/convite/', '/sala/', '/painel/', '/totem/', '/agenda/', '/formulario/']

// Exigem sessão, mas ocupam a tela toda (modo azul), sem menu
const TELAS_CHEIAS = ['/primeiros-passos', '/escolher-clinica']

type Layout = 'desktop' | 'rail' | 'mobile'

/**
 * Casca do app: menu de 232px à esquerda e o painel de trabalho (raio 20, margem 8) com
 * cabeçalho de 60px e a página, que rola por dentro. Menos de 760px: barra embaixo (BottomNav).
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [layout, setLayout] = useState<Layout>('desktop')
  // Menu recolhido: escolha do usuário (lembrada no navegador). Telas < 1180px começam recolhidas.
  const [recolhido, setRecolhido] = useState(false)
  const plano = usePlano()
  // Modo demonstração: guardado na aba (lib/demo.ts, que também trava a rede para nada ser gravado)
  const [demo, setDemo] = useState(false)
  useEffect(() => { protegerRedeNoDemo(); setDemo(ehDemo()) }, [pathname])

  useEffect(() => {
    const check = () => {
      const w = window.innerWidth
      setLayout(w < 760 ? 'mobile' : w < 1180 ? 'rail' : 'desktop')
    }
    check()
    try {
      const salvo = localStorage.getItem('c360-menu-recolhido')
      setRecolhido(salvo !== null ? salvo === '1' : window.innerWidth < 1180)
    } catch { setRecolhido(window.innerWidth < 1180) }
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  const ehPublica =
    pathname === '/' ||
    ROTAS_PUBLICAS.includes(pathname) ||
    PREFIXOS_PUBLICOS.some(p => pathname.startsWith(p))

  // Sessão sem token (login antigo) ou token vencido: volta ao login uma vez.
  // Modo demonstração (?demo=1) e /dev-login não exigem sessão.
  useEffect(() => {
    if (ehPublica) return
    try {
      if (ehDemo()) return
      if (localStorage.getItem('c360_dev') === '1') return
      const logado = localStorage.getItem('medico') || localStorage.getItem('clinica_admin')
      if (!tokenSessao()) {
        const destino = logado ? sairDaConta() + '?expirou=1' : '/login'
        // Espera a Memed limpar o que guardou do médico neste computador
        irDepoisDeSair(destino, d => window.location.replace(d), true)
      }
    } catch {}
  }, [pathname, ehPublica])

  const alternarMenu = () => {
    setRecolhido(r => {
      try { localStorage.setItem('c360-menu-recolhido', r ? '0' : '1') } catch {}
      return !r
    })
  }

  if (ehPublica || TELAS_CHEIAS.includes(pathname)) return <HeaderProvider>{children}</HeaderProvider>

  // Plano Grátis: recurso fora do plano mostra a tela de plano completo no lugar da página
  const recurso = recursoDaRota(pathname)
  const pagina = recurso && plano !== undefined && !recursoLiberado(plano, recurso) ? <PlanoCompleto recurso={recurso} /> : children
  const conteudo = ehConfiguracao(pathname) ? <CascaConfiguracoes empilhar={layout !== 'desktop'}>{pagina}</CascaConfiguracoes> : pagina
  const mobile = layout === 'mobile'

  return (
    <HeaderProvider>
      <div style={{
        height: '100dvh', boxSizing: 'border-box', background: 'var(--fundo)', display: 'flex', overflow: 'hidden',
        ...(mobile ? { padding: '8px 8px calc(80px + env(safe-area-inset-bottom, 0px))' } : {}),
      }}>
        {!mobile && <Sidebar rail={recolhido} onAlternar={alternarMenu} />}
        <div style={{
          flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', margin: mobile ? 0 : '8px 8px 8px 0', overflow: 'hidden',
          background: 'var(--painel)', borderRadius: tokens.radius['3xl'], boxShadow: '0 0 0 1px rgba(20,30,50,0.055)',
        }}>
          <Topbar compacto={mobile} />
          {demo && <SeloDemo />}
          <AvisoConexao />
          <main className="appshell-main" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain' }}>{conteudo}</main>
        </div>
        <BatimentoAutomacoes />
        <AvisosAoVivo />
        <FichaRapidaGlobal />
        <TourGuiado />
        <BuscaComandos />
        {mobile && <BottomNav />}
      </div>
    </HeaderProvider>
  )
}
