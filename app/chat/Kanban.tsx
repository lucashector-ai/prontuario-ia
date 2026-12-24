'use client'
import { useState } from 'react'
import { MoreHorizontal } from '@/components/icones'
import type { ChatApi } from './useChat'
import type { Conversa, EtapaId } from './tipos'
import { ETAPAS, etapaDe, nomeDe, quando } from './tipos'
import { AvatarConversa, Divisor, EtapaBadge, ItemMenu, MenuConversa, Popover } from './pecas'

/** Quadro por etapa. Arraste o cartão ou use o menu dele para mudar a etapa; clique para abrir a conversa. */
export function Kanban({ api, conversas, onAbrir }: { api: ChatApi; conversas: Conversa[]; onAbrir: (id: string) => void }) {
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [sobre, setSobre] = useState<EtapaId | null>(null)

  const soltar = (etapa: EtapaId) => {
    const c = conversas.find(x => x.id === arrastando)
    setArrastando(null); setSobre(null)
    if (c && etapaDe(c) !== etapa) api.mudarEtapa(c, etapa)
  }

  return (
    <div className="msg-quadro">
      {ETAPAS.map(e => {
        const itens = conversas.filter(c => etapaDe(c) === e.id)
        return (
          <section key={e.id} aria-label={`${e.label}, ${itens.length}`} data-alvo={(sobre === e.id && arrastando) || undefined}
            onDragOver={ev => { ev.preventDefault(); if (sobre !== e.id) setSobre(e.id) }}
            onDragLeave={ev => { if (!ev.currentTarget.contains(ev.relatedTarget as Node)) setSobre(null) }}
            onDrop={ev => { ev.preventDefault(); soltar(e.id) }}>
            <h2><i style={{ background: e.cor }} aria-hidden />{e.label}<span>{itens.length}</span></h2>
            <div className="cartoes">
              {itens.length === 0 && <p>Nenhuma conversa aqui. Arraste uma para cá.</p>}
              {itens.map(c => (
                <CartaoKanban key={c.id} c={c} api={api} arrastando={arrastando === c.id}
                  onDragStart={() => setArrastando(c.id)} onDragEnd={() => { setArrastando(null); setSobre(null) }}
                  onAbrir={() => onAbrir(c.id)} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function CartaoKanban({ c, api, arrastando, onDragStart, onDragEnd, onAbrir }: {
  c: Conversa; api: ChatApi; arrastando: boolean; onDragStart: () => void; onDragEnd: () => void; onAbrir: () => void
}) {
  const [menu, setMenu] = useState(false)
  return (
    <article draggable style={{ opacity: arrastando ? 0.45 : 1 }} onDragEnd={onDragEnd}
      onDragStart={ev => { ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', c.id); onDragStart() }}>
      <button type="button" className="abrir" onClick={onAbrir}>
        <span className="quem"><AvatarConversa c={c} size={30} /><span><b>{nomeDe(c)}</b><span>{quando(c.ultima?.criado_em || c.ultimo_contato)}</span></span></span>
        {c.ultima?.conteudo && <span className="previa">{c.ultima.conteudo}</span>}
        <span className="pe"><span>{c.modo === 'humano' ? c.atendente_nome || 'Sem atendente' : 'Com a Sofia'}</span>{c.naoLidas > 0 && <span className="novas"><i aria-hidden />{c.naoLidas} {c.naoLidas === 1 ? 'nova' : 'novas'}</span>}</span>
      </button>
      <button type="button" className="opcoes" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label={`Opções da conversa com ${nomeDe(c)}`}><MoreHorizontal size={16} aria-hidden /></button>
      <Popover aberto={menu} onFechar={() => setMenu(false)} style={{ top: 40, left: 0, right: 0, width: 'auto', minWidth: 0 }}>
        <div style={{ fontSize: 12.5, color: 'var(--texto-3)', padding: '4px 10px' }}>Mover para</div>
        {ETAPAS.filter(e => e.id !== etapaDe(c)).map(e => <ItemMenu key={e.id} label={<EtapaBadge etapa={e.id} />} onClick={() => { setMenu(false); api.mudarEtapa(c, e.id) }} />)}
        <Divisor />
        <MenuConversa c={c} api={api} onFechar={() => setMenu(false)} />
      </Popover>
    </article>
  )
}
