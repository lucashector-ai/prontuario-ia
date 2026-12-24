'use client'
/**
 * Uma notificação na lista (sino e central). Não lida: ponto azul e título mais forte.
 * O botão à direita marca como lida ou não lida sem abrir a notificação.
 */
import { Check, CircleDot } from '@/components/icones'
import { estiloDaNotificacao, tempoRelativo, type Notificacao } from '@/lib/notificacoes'

export function ItemNotificacao({ n, onAbrir, onAlternarLida, compacto }: {
  n: Notificacao
  onAbrir: (n: Notificacao) => void
  onAlternarLida: (n: Notificacao) => void
  compacto?: boolean
}) {
  const { icon: Icone, cor } = estiloDaNotificacao(n)
  const acao = n.lida ? 'Marcar como não lida' : 'Marcar como lida'
  return (
    <div className="notif" data-lida={n.lida || undefined} data-compacto={compacto || undefined}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <button type="button" className="notif-abrir" onClick={() => onAbrir(n)}>
        <Icone size={compacto ? 18 : 20} strokeWidth={1.7} color={cor} aria-hidden />
        <span className="notif-texto">
          <span className="notif-titulo">{!n.lida && <span className="notif-leitor">Não lida: </span>}{n.titulo}</span>
          {n.descricao && <span>{n.descricao}</span>}
        </span>
        <time dateTime={n.criada_em} title={new Date(n.criada_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}>{tempoRelativo(n.criada_em)}</time>
      </button>
      <button type="button" className="notif-marcar" onClick={() => onAlternarLida(n)} title={acao} aria-label={`${acao}: ${n.titulo}`}>
        {!n.lida && <i aria-hidden />}
        {n.lida ? <CircleDot size={15} strokeWidth={1.8} aria-hidden /> : <Check size={15} strokeWidth={2} aria-hidden />}
      </button>
    </div>
  )
}

export function EsqueletoNotificacao({ compacto }: { compacto?: boolean }) {
  return (
    <div style={{ display: 'flex', gap: 14, padding: compacto ? '12px 10px' : '14px 12px', alignItems: 'center' }} aria-hidden>
      <span className="c360-skel" style={{ width: 20, height: 20, borderRadius: 6, flexShrink: 0 }} />
      <span style={{ flex: 1, display: 'grid', gap: 7 }}>
        <span className="c360-skel" style={{ height: 11, width: '62%', borderRadius: 6 }} />
        <span className="c360-skel" style={{ height: 9, width: '40%', borderRadius: 6 }} />
      </span>
    </div>
  )
}

const CSS = `
.notif { position: relative; display: flex; align-items: center; border-radius: 10px; transition: background-color .15s; }
.notif:hover { background: var(--passar); }
.notif-abrir { flex: 1; min-width: 0; display: flex; align-items: flex-start; gap: 14px; padding: 12px 4px 12px 12px; border: 0; border-radius: 10px; background: none; color: var(--texto); font: inherit; text-align: left; cursor: pointer; }
.notif-abrir > svg { flex: none; margin-top: 1px; }
.notif-abrir:focus-visible { outline-offset: -2px; }
.notif-texto { flex: 1; min-width: 0; display: grid; gap: 1px; font-size: 13px; line-height: 1.45; color: var(--texto-3); }
.notif-titulo { font-size: 13.5px; font-weight: 600; color: var(--texto); } .notif[data-lida] .notif-titulo { font-weight: 400; }
.notif-leitor { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.notif time { flex: none; padding-top: 1px; font-size: 13px; color: var(--texto-3); font-variant-numeric: tabular-nums; }
.notif-marcar { position: relative; flex: none; display: grid; place-items: center; width: 32px; height: 32px; margin: 0 8px 0 4px; padding: 0; border: 0; border-radius: 8px; background: none; color: var(--texto-2); cursor: pointer; }
.notif-marcar i { position: absolute; width: 7px; height: 7px; border-radius: 50%; background: var(--azul); } .notif-marcar svg { opacity: 0; }
.notif-marcar:hover, .notif-marcar:focus-visible { background: var(--apagado); } .notif:hover .notif-marcar svg, .notif-marcar:focus-visible svg { opacity: 1; } .notif:hover .notif-marcar i, .notif-marcar:focus-visible i { display: none; }
.notif[data-compacto] .notif-abrir { padding: 10px 2px 10px 10px; gap: 12px; } .notif[data-compacto] .notif-titulo { font-size: 13px; } .notif[data-compacto] .notif-texto, .notif[data-compacto] time { font-size: 12.5px; }
@media (hover: none) { .notif-marcar { width: 40px; height: 40px; margin-right: 4px; } .notif[data-lida] .notif-marcar svg { opacity: .55; } }
`
