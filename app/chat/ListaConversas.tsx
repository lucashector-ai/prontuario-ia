'use client'
/** Coluna da esquerda: com quem está cada conversa, busca, filtros e a lista. */
import { useState } from 'react'
import { AlertCircle, Ban, BellOff, MoreHorizontal, Pin, SlidersHorizontal } from '@/components/icones'
import { Badge, Button, Chip, Field, IconButton, SearchInput, SegmentedControl, Select } from '@/components/ui'
import type { ChatApi } from './useChat'
import type { Canal, Conversa } from './tipos'
import { CANAIS, autorDe, nomeDe, quando, silenciada } from './tipos'
import { AvatarConversa, MenuConversa, Popover } from './pecas'

export type FiltroLista = 'todas' | 'naoLidas' | 'minhas' | 'semAtendente' | 'ia' | 'arquivadas'
export const SEM_ATENDENTE = '__sem__'

export type EstadoFiltros = {
  busca: string; setBusca: (v: string) => void
  filtro: FiltroLista; setFiltro: (f: FiltroLista) => void
  canal: 'todos' | Canal; setCanal: (c: 'todos' | Canal) => void
  atendente: string; setAtendente: (a: string) => void
  nomes: string[]; eu: string
  contagem: Record<FiltroLista, number>
}
const EXTRAS: { id: FiltroLista; label: string }[] = [{ id: 'naoLidas', label: 'Não lidas' }, { id: 'semAtendente', label: 'Sem atendente' }, { id: 'arquivadas', label: 'Arquivadas' }]

/** Busca com o botão de filtros (lista e quadro). No quadro não há o filtro por situação, que já são as colunas. */
export function BuscaEFiltros({ f, soCanal }: { f: EstadoFiltros; soCanal?: boolean }) {
  const [aberto, setAberto] = useState(false)
  const extra = EXTRAS.find(x => x.id === f.filtro)
  const ativos = [
    !soCanal && extra && { k: 'situacao', t: extra.label, x: () => f.setFiltro('todas') },
    f.canal !== 'todos' && { k: 'canal', t: CANAIS.find(k => k.id === f.canal)!.label, x: () => f.setCanal('todos') },
    f.atendente !== 'todos' && { k: 'atendente', t: f.atendente === SEM_ATENDENTE ? 'Sem atendente' : f.atendente, x: () => f.setAtendente('todos') },
  ].filter(Boolean) as { k: string; t: string; x: () => void }[]
  return (
    <div className="msg-busca">
      <div className="linha">
        <SearchInput value={f.busca} onChange={f.setBusca} placeholder="Nome, telefone ou mensagem" style={{ flex: 1, minWidth: 0 }} />
        <span style={{ position: 'relative' }}>
          <IconButton icon={SlidersHorizontal} variant="outline" active={ativos.length > 0} title="Filtrar conversas" aria-expanded={aberto} onClick={() => setAberto(!aberto)} />
          <Popover aberto={aberto} onFechar={() => setAberto(false)} style={{ top: 'calc(100% + 6px)', right: 0, width: 264, padding: 16, display: 'grid', gap: 14 }}>
            {!soCanal && (
              <Field label="Mostrar">
                <Select aria-label="Mostrar" value={extra ? f.filtro : 'todas'} onChange={e => f.setFiltro(e.target.value as FiltroLista)}>
                  <option value="todas">Todas as conversas</option>
                  {EXTRAS.map(x => <option key={x.id} value={x.id}>{x.label} ({f.contagem[x.id]})</option>)}
                </Select>
              </Field>
            )}
            <Field label="Canal">
              <Select aria-label="Canal" value={f.canal} onChange={e => f.setCanal(e.target.value as Canal)}>
                <option value="todos">Todos os canais</option>
                {CANAIS.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}
              </Select>
            </Field>
            <Field label="Quem atende">
              <Select aria-label="Quem atende" value={f.atendente} onChange={e => f.setAtendente(e.target.value)}>
                <option value="todos">Todos os atendentes</option>
                <option value={SEM_ATENDENTE}>Sem atendente</option>
                {f.nomes.map(n => <option key={n} value={n}>{n}{n === f.eu ? ' (você)' : ''}</option>)}
              </Select>
            </Field>
            <Button variant="secondary" size="sm" onClick={() => setAberto(false)}>Ver conversas</Button>
          </Popover>
        </span>
      </div>
      {ativos.length > 0 && <div className="ativos">{ativos.map(a => <Chip key={a.k} ativo onClick={a.x}>{a.t}<span aria-label="Tirar filtro">×</span></Chip>)}</div>}
    </div>
  )
}

export function ListaConversas({ api, conversas, f }: { api: ChatApi; conversas: Conversa[]; f: EstadoFiltros }) {
  const aba = f.filtro === 'minhas' || f.filtro === 'ia' ? f.filtro : 'todas'
  const rotulo = (t: string, n: number) => <>{t} <span style={{ fontWeight: 400, color: 'var(--texto-3)', marginLeft: 3 }}>{n}</span></>
  return (
    <section className="msg-cartao msg-lista" aria-label="Conversas">
      <div className="msg-filtros">
        <SegmentedControl<'todas' | 'minhas' | 'ia'> stretch size="sm" value={aba} onChange={f.setFiltro}
          options={[{ value: 'todas', label: rotulo('Todas', f.contagem.todas) }, { value: 'minhas', label: rotulo('Com você', f.contagem.minhas) }, { value: 'ia', label: rotulo('Com a Sofia', f.contagem.ia) }]} />
        <BuscaEFiltros f={f} />
      </div>
      <div className="msg-itens">
        {api.carregando ? [0, 1, 2, 3, 4].map(i => (
          <div key={i} style={{ display: 'flex', gap: 12, padding: '12px 10px' }} aria-hidden>
            <span className="c360-skel" style={{ width: 34, height: 34, borderRadius: '50%' }} />
            <div style={{ flex: 1, display: 'grid', gap: 8, alignContent: 'center' }}>
              <span className="c360-skel" style={{ width: '50%', height: 11, borderRadius: 5 }} />
              <span className="c360-skel" style={{ width: '80%', height: 9, borderRadius: 5 }} />
            </div>
          </div>
        )) : conversas.length === 0 ? (
          <p className="msg-vazia">{f.busca ? `Nada encontrado para “${f.busca}”.` : aba === 'todas' && f.filtro === 'todas' && f.canal === 'todos' && f.atendente === 'todos' ? 'As conversas aparecem aqui quando alguém escrever para a clínica.' : 'Nenhuma conversa com esse filtro.'}</p>
        ) : conversas.map(c => <ItemConversa key={c.id} c={c} api={api} />)}
      </div>
    </section>
  )
}

function ItemConversa({ c, api }: { c: Conversa; api: ChatApi }) {
  const [menu, setMenu] = useState(false)
  const u = c.ultima
  const autor = u && (u.metadata?.nota ? 'Nota' : autorDe(u, api.nomeUsuario))
  const ativa = api.ativaId === c.id
  return (
    <div className="msg-item" data-ativa={ativa || undefined} data-menu={menu || undefined}>
      <button type="button" className="abrir" onClick={() => api.abrir(c.id)} aria-current={ativa || undefined}>
        <AvatarConversa c={c} />
        <span className="texto">
          <span className="topo">
            <b data-nova={c.naoLidas > 0 || undefined}>{nomeDe(c)}</b>
            {c.bloqueada && <Ban size={13} color="var(--erro)" aria-label="Bloqueado" />}
            {silenciada(c) && <BellOff size={13} color="var(--texto-3)" aria-label="Silenciada" />}
            {c.fixada && <Pin size={13} color="var(--texto-3)" aria-label="Fixada" />}
            <time>{quando(u?.criado_em || c.ultimo_contato)}</time>
          </span>
          <span className="previa">
            {u?.metadata?.falhou && <AlertCircle size={14} color="var(--erro)" aria-label="Não entregue" />}
            <span>{autor ? `${autor}: ` : ''}{u?.conteudo || 'Sem mensagens'}</span>
            {c.naoLidas > 0 && <i role="img" aria-label={`${c.naoLidas} ${c.naoLidas === 1 ? 'mensagem nova' : 'mensagens novas'}`} title={`${c.naoLidas} ${c.naoLidas === 1 ? 'nova' : 'novas'}`} data-mudo={silenciada(c) || undefined} />}
          </span>
          {c.modo === 'humano' && !c.atendente_nome && !c.arquivada && <Badge tone="warning" dot style={{ fontSize: 12.5 }}>Esperando atendente</Badge>}
        </span>
      </button>
      <button type="button" className="opcoes" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label={`Opções da conversa com ${nomeDe(c)}`}><MoreHorizontal size={16} aria-hidden /></button>
      <Popover aberto={menu} onFechar={() => setMenu(false)} style={{ top: 40, right: 8, width: 236 }}>
        <MenuConversa c={c} api={api} onFechar={() => setMenu(false)} />
      </Popover>
    </div>
  )
}
