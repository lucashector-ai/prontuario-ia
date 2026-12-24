'use client'
/**
 * Central de notificações: lidas e não lidas, por data.
 * Carrega mais ao rolar (20 por vez) e para quando acaba; marcar como lida nunca apaga.
 * ?demo=1 mostra dados de exemplo e não grava nada.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BellOff, CheckCheck, RotateCw } from '@/components/icones'
import { usePageHeader } from '@/components/shell/header-context'
import { AcoesDoCabecalho, Button, Card, EmptyState, SegmentedControl } from '@/components/ui'
import { ItemNotificacao, EsqueletoNotificacao } from '@/components/notificacoes/ItemNotificacao'
import {
  listarNotificacoes, marcarNotificacao, marcarTodasLidas, destinoDaNotificacao, agruparPorData, avisarMudanca,
  type Notificacao, type FiltroNotificacoes,
} from '@/lib/notificacoes'
import { comDemo } from '@/lib/demo'

export default function NotificacoesPage() {
  const router = useRouter()
  usePageHeader('Notificações', 'Tudo o que aconteceu na clínica, em um só lugar')

  const [filtro, setFiltro] = useState<FiltroNotificacoes>('todas')
  const [itens, setItens] = useState<Notificacao[]>([])
  const [naoLidas, setNaoLidas] = useState(0)
  const [temMais, setTemMais] = useState(true)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)

  const cursor = useRef<string | null>(null)
  const ocupado = useRef(false)
  const versao = useRef(0)            // descarta respostas de um filtro antigo
  const fim = useRef<HTMLDivElement>(null)

  const carregar = useCallback(async (reiniciar = false) => {
    if (ocupado.current && !reiniciar) return
    const v = reiniciar ? ++versao.current : versao.current
    ocupado.current = true; setCarregando(true); setErro(false)
    try {
      const pg = await listarNotificacoes({ filtro, antes: reiniciar ? null : cursor.current })
      if (v !== versao.current) return
      cursor.current = pg.cursor
      setItens(prev => reiniciar ? pg.itens : [...prev, ...pg.itens.filter(n => !prev.some(p => p.id === n.id))])
      setNaoLidas(pg.naoLidas)
      setTemMais(pg.temMais)
    } catch {
      if (v === versao.current) setErro(true)
    } finally {
      if (v === versao.current) { ocupado.current = false; setCarregando(false) }
    }
  }, [filtro])

  useEffect(() => { cursor.current = null; setItens([]); setTemMais(true); carregar(true) }, [carregar])

  // Rolagem infinita: busca a próxima página quando o fim da lista aparece
  useEffect(() => {
    const el = fim.current
    if (!el || !temMais || erro) return
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) carregar() }, { rootMargin: '300px' })
    obs.observe(el)
    return () => obs.disconnect()
  }, [carregar, temMais, erro, itens.length])

  const alternarLida = async (n: Notificacao, lida = !n.lida) => {
    setItens(prev => prev.map(x => x.id === n.id ? { ...x, lida } : x))
    setNaoLidas(c => Math.max(0, c + (lida ? -1 : 1)))
    await marcarNotificacao(n.id, lida)
    avisarMudanca()
  }

  const abrir = (n: Notificacao) => {
    if (!n.lida) alternarLida(n, true)
    router.push(comDemo(destinoDaNotificacao(n)))
  }

  const lerTodas = async () => {
    setItens(prev => prev.map(x => ({ ...x, lida: true })))
    setNaoLidas(0)
    await marcarTodasLidas()
    avisarMudanca()
  }

  // Em "Não lidas", as que acabaram de ser lidas continuam visíveis até trocar de aba
  const grupos = agruparPorData(itens)
  const vazio = !carregando && !erro && itens.length === 0

  return (
    <div className="c360-pagina notificacoes">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {naoLidas > 0 && (
        <AcoesDoCabecalho>
          <Button variant="secondary" icon={CheckCheck} onClick={lerTodas} aria-label="Marcar todas como lidas"><span className="longo">Marcar todas como lidas</span><span className="curto" aria-hidden>Ler todas</span></Button>
        </AcoesDoCabecalho>
      )}
      <SegmentedControl<FiltroNotificacoes> value={filtro} onChange={setFiltro}
        options={[{ value: 'todas', label: 'Todas' }, { value: 'nao_lidas', label: naoLidas ? `Não lidas ${naoLidas > 99 ? '99+' : naoLidas}` : 'Não lidas' }]} />

      {vazio ? (
        <Card><EmptyState icon={BellOff}
          titulo={filtro === 'nao_lidas' ? 'Nenhuma notificação não lida' : 'Nenhuma notificação ainda'}
          descricao={filtro === 'nao_lidas' ? 'As que você já leu continuam em Todas.' : 'Consultas, confirmações e formulários aparecem aqui.'} /></Card>
      ) : (
        <>
          {grupos.map(g => (
            <section key={g.titulo} aria-label={g.titulo}>
              <h2>{g.titulo}</h2>
              <Card padding={8}>{g.itens.map(n => <ItemNotificacao key={n.id} n={n} onAbrir={abrir} onAlternarLida={x => alternarLida(x)} />)}</Card>
            </section>
          ))}
          {carregando && <Card padding={8} aria-label="Carregando"><EsqueletoNotificacao /><EsqueletoNotificacao /><EsqueletoNotificacao /></Card>}
          {erro && (
            <Card role="alert" className="notif-erro">
              <span>As notificações não carregaram. Confira a internet e tente de novo.</span>
              <Button variant="secondary" size="sm" icon={RotateCw} onClick={() => carregar(itens.length === 0)}>Tentar de novo</Button>
            </Card>
          )}
          {!temMais && !carregando && itens.length > 0 && <p>Você chegou ao fim da lista.</p>}
        </>
      )}
      <div ref={fim} style={{ height: 1 }} />
    </div>
  )
}

const CSS = `
.notificacoes { display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; max-width: 860px !important; }
.notificacoes h2 { margin: 4px 0 8px; font-size: 13.5px; font-weight: 500; color: var(--texto-2); }
.notificacoes > p { margin: 0; padding: 4px 0 12px; font-size: 13px; color: var(--texto-3); text-align: center; }
.notif-erro { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; font-size: 13.5px; }
.c360-acoes .curto { display: none; }
@media (max-width: 759px) { .c360-acoes .longo { display: none; } .c360-acoes .curto { display: inline; } }
`
