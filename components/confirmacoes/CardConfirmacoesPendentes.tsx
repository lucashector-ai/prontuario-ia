'use client'
/**
 * Quem ainda não confirmou presença, do maior risco de falta para o menor.
 * Fica na Agenda, em "Confirmar presença". Só mostra: quem chama traz a lista e grava.
 */
import { Check, CheckCheck } from '@/components/icones'
import { Avatar, Badge, Button, EmptyState } from '@/components/ui'
import type { BadgeTone } from '@/components/ui'
import { nomeDe } from '@/components/agenda/comum'
import type { RiscoFalta } from '@/lib/agenda/riscoFalta'

/** Em que pé está o lembrete deste horário. */
function situacao(a: any): { texto: string; tom: BadgeTone } {
  if (a.confirmacao_24h_status === 'nao_confirmado') return { texto: 'Avisou que não vem', tom: 'danger' }
  if (a.confirmacao_24h_status === 'reagendou') return { texto: 'Quer remarcar', tom: 'info' }
  if (a.confirmacao_24h_status === 'erro_envio') return { texto: 'Mensagem não entregue', tom: 'danger' }
  if (a.confirmacao_24h_enviada) return { texto: 'Sem resposta', tom: 'warning' }
  if (a.lembrete_48h_enviado) return { texto: 'Lembrete enviado', tom: 'neutral' }
  return { texto: 'Lembrete não enviado', tom: 'neutral' }
}

function quando(iso: string) {
  const d = new Date(iso), hoje = new Date(), amanha = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1)
  const dia = d.toDateString() === hoje.toDateString() ? 'Hoje' : d.toDateString() === amanha.toDateString() ? 'Amanhã'
    : d.toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '').replace(/^./, c => c.toUpperCase()) + ', ' + d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  return `${dia} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

export function CardConfirmacoesPendentes({ itens, riscos, confirmando, onConfirmar, onMensagens, onAbrir }: {
  itens: any[]
  riscos: Map<string, RiscoFalta>
  /** id do horário sendo gravado agora */
  confirmando: string | null
  onConfirmar: (ag: any) => void
  onMensagens: (ag: any) => void
  onAbrir: (ag: any) => void
}) {
  if (!itens.length) return <EmptyState icon={CheckCheck} titulo="Todos confirmaram" descricao="Ninguém com consulta até amanhã está sem confirmar." />
  return (
    <>
      <p style={{ margin: '0 0 12px', color: 'var(--texto-2)' }}>Consultas até amanhã e, nos próximos 3 dias, quem tem risco de faltar.</p>
      <ul className="ag-lista">
        {itens.map(a => {
          const nome = nomeDe(a), s = situacao(a), r = riscos.get(a.id)
          return (
            <li key={a.id}>
              <Avatar nome={nome} size={32} />
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <button type="button" onClick={() => onAbrir(a)} title="Ver na agenda" style={{ border: 0, background: 'none', padding: 0, font: 'inherit', fontWeight: 500, color: 'var(--texto)', textAlign: 'left', cursor: 'pointer' }}>{nome}</button>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 12px', color: 'var(--texto-2)' }}><span>{quando(a.data_hora)}</span><Badge tone={s.tom} dot>{s.texto}</Badge></div>
                {r && r.nivel !== 'baixo' && <div style={{ fontSize: 12.5, color: 'var(--texto-3)', marginTop: 2 }}>{r.nivel === 'alto' ? 'Risco alto' : 'Risco médio'} de falta. {r.motivos.join('. ')}.</div>}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                  <Button variant="secondary" size="sm" icon={Check} disabled={confirmando === a.id} onClick={() => onConfirmar(a)}>{confirmando === a.id ? 'Confirmando…' : 'Confirmar'}</Button>
                  <Button variant="ghost" size="sm" onClick={() => onMensagens(a)}>Abrir em Mensagens</Button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

export default CardConfirmacoesPendentes
