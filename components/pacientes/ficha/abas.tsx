'use client'
/** Abas da ficha: consultas, agenda, linha do tempo, prescrições e financeiro (esta última segue sem botão). */
import { CalendarDays, CalendarPlus, ChevronLeft, ClipboardList, Plus, Receipt, Stethoscope, Trash2 } from '@/components/icones'
import { Badge, Button, Card, EmptyState, IconButton, type BadgeTone } from '@/components/ui'
import { Numeros } from '../base'
import { dataCurta, horaMin } from '../formatos'
import { Assinatura, Cids, ehTele, TeleMarca, tituloConsulta } from './registro'

const TIPO: Record<string, string> = { consulta: 'Consulta', retorno: 'Retorno', exame: 'Exame', urgencia: 'Urgência' }
const STATUS: Record<string, [string, BadgeTone]> = { agendado: ['Agendado', 'info'], confirmado: ['Confirmado', 'success'], cancelado: ['Cancelado', 'neutral'], realizado: ['Realizado', 'neutral'], faltou: ['Faltou', 'danger'] }
const resumo = (t: string | null, n: number) => { const s = (t || '').trim(); return s.length > n ? s.slice(0, n).trimEnd() + '…' : s }

export function UltimasConsultas({ consultas, medico, onAbrir, onTodas }: { consultas: any[]; medico: (id: string) => string; onAbrir: (c: any) => void; onTodas: () => void }) {
  return (
    <Card padding={0}>
      <div className="gc-barra"><h2 className="gc-h2" style={{ flex: 1 }}>Últimas consultas</h2>{consultas.length > 4 && <button type="button" className="gc-link" onClick={onTodas}>Ver as {consultas.length}</button>}</div>
      {!consultas.length ? <EmptyState icon={Stethoscope} titulo="Nenhuma consulta ainda" descricao="Quando a primeira terminar, o resumo aparece aqui." /> : (
        <ul className="ficha-consultas">{consultas.slice(0, 4).map(c => (
          <li key={c.id}><button type="button" onClick={() => onAbrir(c)}>
            <span>{dataCurta(c.criado_em)}</span>
            <span><b>{tituloConsulta(c)}</b><span className="res">{c.avaliacao || c.subjetivo || 'Sem relato registrado'}</span></span>
            <span style={{ display: 'grid', gap: 4, justifyItems: 'start' }}>{medico(c.medico_id)}<Assinatura c={c} /></span>
          </button></li>
        ))}</ul>
      )}
    </Card>
  )
}

export function AbaConsultas({ consultas, aberta, medico, onEscolher, detalhe }: { consultas: any[]; aberta: any; medico: (id: string) => string; onEscolher: (c: any | null) => void; detalhe: React.ReactNode }) {
  if (!consultas.length) return <Card><EmptyState icon={Stethoscope} titulo="Nenhuma consulta ainda" descricao="Inicie uma consulta para registrar a primeira." /></Card>
  return (
    <div className="ficha-lista" data-aberta={aberta ? true : undefined}>
      <Card padding={6} className="indice">
        {consultas.map(c => (
          <button key={c.id} type="button" className="ficha-item" aria-current={aberta?.id === c.id || undefined} onClick={() => onEscolher(c)}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><b style={{ flex: 1 }}>{dataCurta(c.criado_em)}, {horaMin(c.criado_em)}</b><TeleMarca c={c} /></span>
            <span>{resumo(tituloConsulta(c), 60)}</span>
            <span style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 13, color: 'var(--texto-3)' }}>{medico(c.medico_id)}{ehTele(c) && <span>Teleconsulta</span>}<Assinatura c={c} /></span>
          </button>
        ))}
      </Card>
      {aberta ? (
        <div className="gc-coluna">
          <span className="voltar"><Button variant="ghost" size="sm" icon={ChevronLeft} onClick={() => onEscolher(null)}>Todas as consultas</Button></span>
          <Card padding={0}>{detalhe}</Card>
        </div>
      ) : <Card><EmptyState icon={ClipboardList} titulo="Escolha uma consulta" descricao="O prontuário dela abre aqui." /></Card>}
    </div>
  )
}

export function AbaAgenda({ ags, onNovo, onMudar, onExcluir }: { ags: any[]; onNovo: () => void; onMudar: (id: string, status: string) => void; onExcluir: (id: string) => void }) {
  const lista = [...ags].sort((a, b) => new Date(b.data_hora).getTime() - new Date(a.data_hora).getTime())
  return (
    <Card padding={0}>
      <div className="gc-barra"><h2 className="gc-h2" style={{ flex: 1 }}>Agenda do paciente</h2><Button variant="secondary" size="sm" icon={Plus} onClick={onNovo}>Agendar</Button></div>
      {!lista.length ? <EmptyState icon={CalendarDays} titulo="Nada na agenda" descricao="Marque a próxima consulta deste paciente." acao={<Button variant="secondary" icon={CalendarPlus} onClick={onNovo}>Agendar</Button>} /> : (
        <div className="gc-rolagem">
          <table className="gc-tabela">
            <thead><tr><th>Data</th><th>Motivo</th><th className="so-largo">Tipo</th><th>Situação</th><th aria-label="Ações" /></tr></thead>
            <tbody>{lista.map(a => {
              const passou = new Date(a.data_hora) < new Date(), [texto, tom] = STATUS[a.status] || [a.status, 'neutral' as BadgeTone]
              return (
                <tr key={a.id}>
                  <td className="forte">{dataCurta(a.data_hora)}, {horaMin(a.data_hora)}</td>
                  <td style={{ whiteSpace: 'normal' }}>{a.motivo || 'Consulta'}{a.observacoes && <span className="sub">{a.observacoes}</span>}</td>
                  <td className="so-largo">{TIPO[a.tipo] || a.tipo}</td>
                  <td><Badge tone={tom} dot>{texto}</Badge></td>
                  <td>
                    <span style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', alignItems: 'center', flexWrap: 'wrap' }}>
                      {!passou && a.status === 'agendado' && <><button type="button" className="gc-link" onClick={() => onMudar(a.id, 'confirmado')}>Confirmar</button><button type="button" className="gc-link" style={{ color: 'var(--erro)' }} onClick={() => onMudar(a.id, 'cancelado')}>Cancelar</button></>}
                      {passou && a.status !== 'realizado' && a.status !== 'cancelado' && <button type="button" className="gc-link" onClick={() => onMudar(a.id, 'realizado')}>Marcar realizado</button>}
                      <IconButton icon={Trash2} size={32} aria-label={`Excluir agendamento de ${dataCurta(a.data_hora)}`} title="Excluir" onClick={() => onExcluir(a.id)} />
                    </span>
                  </td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

export function LinhaDoTempo({ consultas, pdf }: { consultas: any[]; pdf: (c: any) => React.ReactNode }) {
  if (!consultas.length) return <Card><EmptyState icon={Stethoscope} titulo="Nenhuma consulta ainda" descricao="Cada consulta entra aqui, da mais nova para a mais antiga." /></Card>
  return (
    <Card padding={0}>
      <ol className="ficha-tempo">{consultas.map((c, i) => {
        const antes = consultas[i + 1] // a lista vem da mais nova para a mais antiga
        const mesmaQueixa = antes?.subjetivo && c.subjetivo && c.subjetivo.slice(0, 50) === antes.subjetivo.slice(0, 50)
        const repetidos = (c.cids || []).filter((x: any) => antes?.cids?.some((y: any) => y.codigo === x.codigo))
        return (
          <li key={c.id}>
            <div style={{ display: 'flex', gap: '4px 14px', alignItems: 'center', flexWrap: 'wrap' }}>
              <b style={{ fontWeight: 600, color: 'var(--texto)' }}>{tituloConsulta(c)}</b><span>{dataCurta(c.criado_em)}, {horaMin(c.criado_em)}</span><Assinatura c={c} /><span style={{ marginLeft: 'auto' }}>{pdf(c)}</span>
            </div>
            {c.alertas?.length > 0 && <div style={{ color: 'var(--erro)' }}>Alerta: {c.alertas.filter((a: any) => typeof a === 'string').join('; ')}</div>}
            {c.subjetivo && <div>{resumo(c.subjetivo, 160)}</div>}
            {c.avaliacao && <div>Avaliação: {resumo(c.avaliacao, 160)}</div>}
            {c.cids?.length > 0 && <Cids cids={c.cids} />}
            {(mesmaQueixa || repetidos.length > 0) && <div style={{ color: 'var(--atencao)' }}>{[mesmaQueixa && 'Mesma queixa da consulta anterior', repetidos.length > 0 && `CID ${repetidos.map((x: any) => x.codigo).join(', ')} se repete desde a consulta anterior`].filter(Boolean).join('. ')}.</div>}
          </li>
        )
      })}</ol>
    </Card>
  )
}

export function Prescricoes({ lista }: { lista: any[] }) {
  if (!lista.length) return null
  return (
    <Card padding={0}>
      <div className="gc-barra"><h2 className="gc-h2" style={{ flex: 1 }}>Prescrições pela Memed</h2><span className="gc-apoio">{lista.length}</span></div>
      <ul className="ficha-consultas" style={{ paddingBottom: 14 }}>{lista.slice(0, 5).map(p => {
        const rx = p.dados_memed?.prescricao, meds = rx?.medicamentos || [], crm = rx?.medico?.board
        return (
          <li key={p.id} style={{ padding: '12px 8px', fontSize: 13.5, lineHeight: 1.5, color: 'var(--texto-2)' }}>
            <div><b style={{ display: 'inline' }}>{dataCurta(p.criado_em)}, {horaMin(p.criado_em)}</b> {[rx?.medico?.nome_medico || p.medicos?.nome, crm?.board_number && crm?.board_state && `CRM ${crm.board_number}/${crm.board_state}`, `nº ${String(p.prescricao_id_memed || p.id).slice(0, 8)}`].filter(Boolean).join(', ')}</div>
            {meds.slice(0, 4).map((m: any, i: number) => <div key={i} style={{ marginTop: 4 }}><b>{m.nome || m.descricao || 'Medicamento'}</b>{m.sanitized_posology}</div>)}
            {meds.length > 4 && <div>Mais {meds.length - 4} {meds.length === 5 ? 'medicamento' : 'medicamentos'}</div>}
          </li>
        )
      })}</ul>
    </Card>
  )
}

const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export function AbaFinanceiro({ comandas, carregando, onNova, onAbrir }: { comandas: any[]; carregando: boolean; onNova: () => void; onAbrir: (id: string) => void }) {
  const soma = (l: any[]) => l.reduce((t, c) => t + Number(c.valor_final ?? c.valor_total ?? 0), 0)
  const fechadas = comandas.filter(c => c.status === 'fechada' || c.status === 'paga'), pago = soma(fechadas)
  return (
    <div className="gc-coluna">
      <Numeros itens={[{ rotulo: 'Total pago', valor: reais(pago) }, { rotulo: 'Em aberto', valor: reais(soma(comandas.filter(c => c.status === 'aberta'))) }, { rotulo: 'Comandas', valor: comandas.length }, { rotulo: 'Valor médio', valor: reais(fechadas.length ? pago / fechadas.length : 0) }]} />
      <Card padding={0}>
        <div className="gc-barra"><h2 className="gc-h2" style={{ flex: 1 }}>Comandas</h2><Button variant="secondary" size="sm" icon={Plus} onClick={onNova}>Nova comanda</Button></div>
        {carregando ? <p className="gc-apoio" style={{ padding: 20 }}>Carregando…</p> : !comandas.length ? <EmptyState icon={Receipt} titulo="Nenhuma comanda ainda" /> : (
          <div className="gc-rolagem"><table className="gc-tabela"><thead><tr><th>Número</th><th>Data</th><th className="so-largo">Médico</th><th className="num">Valor</th><th>Situação</th></tr></thead>
            <tbody>{comandas.map(c => {
              const paga = c.status === 'fechada' || c.status === 'paga', cancelada = c.status === 'cancelada'
              return <tr key={c.id}><td><button type="button" className="gc-link" onClick={() => onAbrir(c.id)}>{c.id.slice(0, 8)}</button></td><td>{dataCurta(c.created_at)}</td><td className="so-largo">{[c.medicos?.nome, c.forma_pagamento].filter(Boolean).join(', ')}</td><td className="num forte">{reais(Number(c.valor_final ?? c.valor_total ?? 0))}</td><td><Badge dot tone={paga ? 'success' : cancelada ? 'neutral' : 'warning'}>{paga ? 'Pago' : cancelada ? 'Cancelado' : 'Em aberto'}</Badge></td></tr>
            })}</tbody></table></div>
        )}
      </Card>
    </div>
  )
}
