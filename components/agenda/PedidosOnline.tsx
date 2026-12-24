'use client'
/** Pedidos de horário feitos pelo paciente na agenda online. */
import { CalendarCheck } from '@/components/icones'
import { Avatar, Badge, Button, Drawer, EmptyState } from '@/components/ui'
import { diaDaSemana, fmtHora } from './comum'

export function PedidosOnline({ pedidos, variosProfissionais, respondendo, onResponder, onClose }: { pedidos: any[]; variosProfissionais: boolean; respondendo: string | null; onResponder: (p: any, acao: 'confirmar' | 'rejeitar') => void; onClose: () => void }) {
  return (
    <Drawer titulo="Pedidos da agenda online" onClose={onClose} largura={460}>
      {!pedidos.length ? <EmptyState icon={CalendarCheck} titulo="Nenhum pedido esperando" descricao="Quando um paciente pedir um horário pelo link, ele aparece aqui." /> : (
        <>
          <p style={{ margin: '0 0 12px', color: 'var(--texto-2)' }}>Ao confirmar, a consulta entra na agenda e o paciente é ligado ao cadastro pelo telefone.</p>
          <ul className="ag-lista">
            {pedidos.map(p => {
              const d = new Date(p.data_hora)
              return (
                <li key={p.id}>
                  <Avatar nome={p.nome_paciente} size={32} />
                  <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                    <div style={{ display: 'flex', gap: '2px 10px', flexWrap: 'wrap', alignItems: 'center' }}><span style={{ fontWeight: 500 }}>{p.nome_paciente}</span>{p.primeira_consulta && <Badge tone="info" dot style={{ fontSize: 12.5 }}>Primeira consulta</Badge>}</div>
                    <div>{diaDaSemana(d)}, {d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às {fmtHora(d)}{variosProfissionais && p.medico?.nome ? ` com ${p.medico.nome}` : ''}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--texto-3)' }}>{[p.telefone, p.motivo].filter(Boolean).join(', ')}</div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                      <Button size="sm" variant="secondary" disabled={respondendo === p.id} onClick={() => onResponder(p, 'confirmar')}>Confirmar</Button>
                      <Button size="sm" variant="danger" disabled={respondendo === p.id} onClick={() => onResponder(p, 'rejeitar')}>Recusar</Button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </Drawer>
  )
}
