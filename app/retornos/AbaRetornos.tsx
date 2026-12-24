'use client'
/** Retornos previstos: quem está atrasado, quem vem no prazo, quem já marcou. O convite sai pelo WhatsApp. */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarClock, CalendarPlus, Check, Pencil, Plus, RotateCcw, X } from '@/components/icones'
import { Esqueleto, ItemSuspenso, MenuLinha } from '@/components/pacientes/base'
import { EscolherPaciente, type PacienteLeve } from '@/components/pacientes/EscolherPaciente'
import { ATALHOS_DIAS, diffDias, fmtDia, hojeISO, relativo, somarDias, telefoneBonito } from '@/components/retornos/datas'
import { AcoesDoCabecalho, Badge, Button, Card, Chip, EmptyState, Field, Input, Modal, ProgressBar, SearchInput, Tabs, type BadgeTone } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { supabase } from '@/lib/supabase'
import type { MedicoCtx } from './page'
import { PACIENTES_DEMO, retornosDemo, type Retorno, type StatusRetorno } from './tipos'

type Filtro = 'abertos' | 'atrasados' | 'prazo' | 'agendados' | 'finalizados'
const STATUS_UI: Record<StatusRetorno, [string, BadgeTone]> = { pendente: ['Aguardando', 'neutral'], lembrado: ['Convite enviado', 'info'], agendado: ['Marcado', 'success'], concluido: ['Voltou', 'neutral'], descartado: ['Descartado', 'neutral'] }
const ORIGEM_LABEL = { ia: 'Sugerido pela IA', consulta: 'Definido na consulta', manual: 'Criado pela equipe' }
const VAZIO: Record<Filtro, [string, string]> = {
  abertos: ['Nenhum retorno em aberto', 'Ao fim da consulta, a IA sugere o prazo de retorno. Você também pode criar um aqui.'],
  atrasados: ['Ninguém atrasado', 'Todos os retornos em aberto ainda estão no prazo.'],
  prazo: ['Nenhum retorno no prazo', 'Os próximos retornos previstos aparecem aqui.'],
  agendados: ['Ninguém marcou ainda', 'Quando a consulta entra na agenda, o retorno passa para cá sozinho.'],
  finalizados: ['Nada finalizado', 'Quem já voltou e os retornos descartados aparecem aqui.'],
}

export default function AbaRetornos({ medico, demo }: { medico: MedicoCtx; demo: boolean }) {
  const router = useRouter()
  const [retornos, setRetornos] = useState<Retorno[]>([])
  const [carregando, setCarregando] = useState(true)
  const [aviso, setAviso] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<Filtro>('abertos')
  const [busca, setBusca] = useState('')
  const [modalNovo, setModalNovo] = useState(false)
  const [editando, setEditando] = useState<Retorno | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const hoje = hojeISO()

  const carregar = useCallback(async () => {
    if (demo) { setRetornos(r => r.length ? r : retornosDemo(medico.id)); setCarregando(false); return }
    try {
      const r = await fetch(`/api/retornos?medico_id=${medico.id}`)
      const j = await r.json()
      if (!r.ok) { setAviso(j.falta_migration ? 'Os retornos ainda não estão ativos na sua conta. Fale com o suporte do Clinical 360 para liberar.' : (j.error || 'Não foi possível carregar a lista. Tente de novo.')); setRetornos([]) }
      else { setAviso(null); setRetornos(j.retornos || []) }
    } catch { setAviso('Sem conexão com a internet. Confira e tente de novo.') }
    setCarregando(false)
  }, [demo, medico.id])
  useEffect(() => { carregar() }, [carregar])

  const contagem = useMemo(() => {
    const aberto = (r: Retorno) => r.status === 'pendente' || r.status === 'lembrado'
    return {
      abertos: retornos.filter(aberto), atrasados: retornos.filter(r => aberto(r) && r.data_prevista < hoje), prazo: retornos.filter(r => aberto(r) && r.data_prevista >= hoje),
      agendados: retornos.filter(r => r.status === 'agendado'), finalizados: retornos.filter(r => r.status === 'concluido' || r.status === 'descartado'),
    }
  }, [retornos, hoje])
  const doMes = retornos.filter(r => r.status !== 'descartado' && r.data_prevista.slice(0, 7) === hoje.slice(0, 7))
  const resolvidosMes = doMes.filter(r => r.status === 'agendado' || r.status === 'concluido').length
  const semana = contagem.prazo.filter(r => r.data_prevista <= somarDias(hoje, 6)).length

  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return contagem[filtro]
      .filter(r => !q || (r.paciente?.nome || '').toLowerCase().includes(q) || (r.motivo || '').toLowerCase().includes(q))
      .sort((a, b) => filtro === 'finalizados' ? b.data_prevista.localeCompare(a.data_prevista) : a.data_prevista.localeCompare(b.data_prevista))
  }, [contagem, filtro, busca])

  // ── Ações ──────────────────────────────────────────────────────────────────
  const atualizarLocal = (id: string, patch: Partial<Retorno>) => setRetornos(rs => rs.map(r => r.id === id ? { ...r, ...patch } : r))

  const patch = async (r: Retorno, dados: Record<string, any>, ok: string) => {
    setOcupado(r.id)
    try {
      if (demo) {
        const local: Partial<Retorno> = { ...dados }
        if (dados.acao === 'lembrar') { delete (local as any).acao; local.status = r.status === 'pendente' ? 'lembrado' : r.status; local.lembrete_enviado_em = new Date().toISOString() }
        if (dados.data_prevista && dados.data_prevista !== r.data_prevista) { local.lembrete_enviado_em = null; if (r.status === 'lembrado' && !dados.status) local.status = 'pendente' }
        atualizarLocal(r.id, local)
        notificar(ok + ' na demonstração')
        return true
      }
      const res = await fetch('/api/retornos', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: r.id, ...dados }) })
      const j = await res.json()
      if (!res.ok) { notificar(j.error || 'Não deu para salvar. Tente de novo.', 'erro'); return false }
      atualizarLocal(r.id, j.retorno)
      notificar(ok)
      return true
    } catch {
      notificar('Sem conexão com a internet. Tente de novo.', 'erro'); return false
    } finally { setOcupado(null) }
  }

  const agendar = (r: Retorno) => {
    if (demo) { notificar(`Abriria a agenda para marcar ${r.paciente?.nome || 'o paciente'}`, 'info'); return }
    const q = new URLSearchParams({ novo: '1', paciente_id: r.paciente_id, tipo: 'retorno', data: r.data_prevista.slice(0, 10) })
    if (r.motivo) q.set('motivo', `Retorno: ${r.motivo}`)
    router.push('/agenda?' + q.toString())
  }
  const lembrar = async (r: Retorno) => {
    if (!r.paciente?.telefone) { notificar('Paciente sem telefone. Cadastre o número na ficha.', 'erro'); return }
    const ok = await confirmar({
      titulo: 'Enviar o convite agora?',
      mensagem: `${r.paciente.nome} vai receber no WhatsApp um convite para agendar o retorno previsto para ${fmtDia(r.data_prevista)}.`,
      confirmar: 'Enviar convite',
    })
    if (ok) patch(r, { acao: 'lembrar' }, 'Convite enviado')
  }
  const concluir = (r: Retorno) => patch(r, { status: 'concluido' }, 'Retorno concluído')
  const reabrir = (r: Retorno) => patch(r, { status: 'pendente' }, 'Retorno reaberto')
  const descartar = async (r: Retorno) => {
    const ok = await confirmar({
      titulo: 'Descartar este retorno?',
      mensagem: `${r.paciente?.nome || 'O paciente'} deixa de receber convites deste retorno. Dá para reabrir em Finalizados.`,
      confirmar: 'Descartar', perigo: true,
    })
    if (ok) patch(r, { status: 'descartado' }, 'Retorno descartado')
  }

  const criar = async (dados: { paciente: { id: string; nome: string; telefone: string | null }; data_prevista: string; motivo: string }) => {
    if (demo) {
      setRetornos(rs => [...rs, {
        id: 'ret-' + Date.now(), medico_id: medico.id, paciente_id: dados.paciente.id, data_prevista: dados.data_prevista,
        motivo: dados.motivo || null, origem: 'manual', status: 'pendente', lembrete_enviado_em: null, criado_em: new Date().toISOString(), paciente: dados.paciente,
      }])
      notificar('Retorno criado na demonstração')
      return true
    }
    try {
    const res = await fetch('/api/retornos', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ medico_id: medico.id, paciente_id: dados.paciente.id, data_prevista: dados.data_prevista, motivo: dados.motivo, origem: 'manual' }),
    })
    const j = await res.json()
    if (!res.ok) { notificar(j.error || 'Não foi possível criar', 'erro'); return false }
    setRetornos(rs => [...rs, { ...j.retorno, paciente: dados.paciente }])
    notificar('Retorno criado. O convite sai 7 dias antes')
    return true
    } catch { notificar('Sem conexão com a internet. Tente de novo.', 'erro'); return false }
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      <AcoesDoCabecalho><Button icon={Plus} onClick={() => setModalNovo(true)}>Novo retorno</Button></AcoesDoCabecalho>
      {aviso && <div className="gc-aviso" role="alert"><span style={{ flex: 1 }}>{aviso}</span><button type="button" className="gc-link" onClick={() => { setCarregando(true); carregar() }}>Tentar de novo</button></div>}
      <div className="gc-duas">
        <Card padding={0}>
          <div className="gc-barra">
            <div className="gc-filtros"><Tabs style={{ marginBottom: 0 }} ativa={filtro} onChange={f => setFiltro(f as Filtro)} tabs={([['abertos', 'Todos'], ['atrasados', 'Atrasados'], ['prazo', 'No prazo'], ['agendados', 'Já marcados'], ['finalizados', 'Finalizados']] as [Filtro, string][]).map(([id, l]) => ({ id, label: `${l} ${contagem[id].length}` }))} /></div>
            <SearchInput value={busca} onChange={setBusca} placeholder="Buscar paciente ou motivo" style={{ flex: '1 1 210px', maxWidth: 280 }} />
          </div>
          {carregando ? <Esqueleto /> : !visiveis.length ? (
            busca ? <EmptyState icon={CalendarClock} titulo="Nada encontrado" descricao={`Nenhum retorno com "${busca}".`} acao={<Button variant="secondary" onClick={() => setBusca('')}>Limpar busca</Button>} />
              : <EmptyState icon={CalendarClock} titulo={VAZIO[filtro][0]} descricao={VAZIO[filtro][1]} />
          ) : (
            <div className="gc-rolagem"><table className="gc-tabela">
              <thead><tr><th>Paciente</th><th className="so-largo">Motivo</th><th className="so-largo">Previsto para</th><th>Situação</th><th aria-label="Ações" /></tr></thead>
              <tbody>{visiveis.map(r => <Linha key={r.id} r={r} hoje={hoje} ocupado={ocupado === r.id} onAgendar={() => agendar(r)} onLembrar={() => lembrar(r)} onConcluir={() => concluir(r)} onEditar={() => setEditando(r)} onDescartar={() => descartar(r)} onReabrir={() => reabrir(r)} />)}</tbody>
            </table></div>
          )}
        </Card>
        <aside className="gc-coluna gc-lado">
          <Card>
            <h2 className="gc-h2">Previstos para este mês</h2>
            <p style={{ margin: '10px 0', fontSize: 13.5, color: 'var(--texto-2)' }}><b style={{ fontSize: 23, fontWeight: 600, letterSpacing: '-.02em', color: 'var(--texto)' }}>{resolvidosMes}</b> de {doMes.length} já {doMes.length === 1 ? 'voltou ou marcou' : 'voltaram ou marcaram'}</p>
            <ProgressBar valor={doMes.length ? (resolvidosMes / doMes.length) * 100 : 0} />
            <p className="gc-apoio" style={{ marginTop: 12 }}>{semana ? `${semana} ${semana === 1 ? 'retorno previsto' : 'retornos previstos'} para os próximos 7 dias.` : 'Nenhum retorno previsto para os próximos 7 dias.'}</p>
          </Card>
          <Card>
            <h2 className="gc-h2">Convite pelo WhatsApp</h2>
            <p className="gc-apoio" style={{ marginTop: 6 }}>O paciente recebe um convite 7 dias antes da data prevista. Para chamar antes disso, ou de novo, use Convidar na lista.</p>
          </Card>
        </aside>
      </div>

      {modalNovo && <ModalNovoRetorno medico={medico} demo={demo} onFechar={() => setModalNovo(false)} onCriar={async d => { if (await criar(d)) setModalNovo(false) }} />}
      {editando && (
        <ModalEditar r={editando} onFechar={() => setEditando(null)}
          onSalvar={async (data, motivo) => { if (await patch(editando, { data_prevista: data, motivo }, 'Retorno atualizado')) setEditando(null) }} />
      )}
    </>
  )
}

function Linha({ r, hoje, ocupado, onAgendar, onLembrar, onConcluir, onEditar, onDescartar, onReabrir }: {
  r: Retorno; hoje: string; ocupado: boolean
  onAgendar: () => void; onLembrar: () => void; onConcluir: () => void; onEditar: () => void; onDescartar: () => void; onReabrir: () => void
}) {
  const nome = r.paciente?.nome || 'Paciente removido'
  const aberto = r.status === 'pendente' || r.status === 'lembrado', atrasado = aberto && r.data_prevista < hoje
  const [texto, tom] = atrasado && r.status === 'pendente' ? ['Atrasado', 'warning' as BadgeTone] : STATUS_UI[r.status]
  const prazo = <span style={{ color: atrasado ? 'var(--atencao)' : undefined }}>{relativo(r.data_prevista)}</span>
  return (
    <tr style={{ opacity: ocupado ? .55 : 1 }} aria-busy={ocupado}>
      <td className="forte" style={{ whiteSpace: 'normal' }}>{nome}<span className="sub" style={r.paciente?.telefone ? undefined : { color: 'var(--atencao)' }}>{telefoneBonito(r.paciente?.telefone)}</span><span className="sub gc-so-celular">{r.motivo || 'Sem motivo'}, {fmtDia(r.data_prevista)}, {prazo}</span></td>
      <td className="so-largo" style={{ whiteSpace: 'normal' }}>{r.motivo || 'Sem motivo informado'}<span className="sub">{ORIGEM_LABEL[r.origem] || ORIGEM_LABEL.manual}</span></td>
      <td className="so-largo">{fmtDia(r.data_prevista, true)}<span className="sub">{prazo}</span></td>
      <td title={r.lembrete_enviado_em ? `Convite enviado em ${new Date(r.lembrete_enviado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : undefined}><Badge tone={tom} dot>{texto}</Badge></td>
      <td><span className="gc-acoes">
        {aberto && <button type="button" className="gc-link" disabled={ocupado} onClick={onLembrar}>Convidar</button>}
        {(aberto || r.status === 'agendado') && (
          <MenuLinha rotulo={`Mais ações para ${nome}`} disabled={ocupado}>
            {aberto && <ItemSuspenso icone={CalendarPlus} onClick={onAgendar}>Agendar consulta</ItemSuspenso>}
            <ItemSuspenso icone={Check} onClick={onConcluir}>Marcar que voltou</ItemSuspenso>
            {aberto && <ItemSuspenso icone={Pencil} onClick={onEditar}>Editar data e motivo</ItemSuspenso>}
            {aberto && <ItemSuspenso icone={X} onClick={onDescartar}>Descartar</ItemSuspenso>}
          </MenuLinha>
        )}
        {(r.status === 'concluido' || r.status === 'descartado') && <button type="button" className="gc-link" disabled={ocupado} onClick={onReabrir} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><RotateCcw size={15} aria-hidden />Reabrir</button>}
      </span></td>
    </tr>
  )
}

// ── Seletor de data (atalhos + data livre) ─────────────────────────────────

function SeletorData({ valor, onChange }: { valor: string; onChange: (iso: string) => void }) {
  const hoje = hojeISO()
  const n = valor ? diffDias(hoje, valor) : null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {ATALHOS_DIAS.map(a => <Chip key={a.dias} ativo={n === a.dias} onClick={() => onChange(somarDias(hoje, a.dias))}>{a.label}</Chip>)}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Input type="date" min={hoje} value={valor} onChange={e => onChange(e.target.value)} style={{ flex: '0 1 190px' }} aria-label="Data prevista" />
        {valor && <span style={{ fontSize: 13, color: 'var(--texto-2)' }}>{fmtDia(valor, true)}, {relativo(valor)}</span>}
      </div>
    </div>
  )
}

// ── Modais ──────────────────────────────────────────────────────────────────

type PacLite = PacienteLeve

function ModalNovoRetorno({ medico, demo, onFechar, onCriar }: {
  medico: MedicoCtx; demo: boolean; onFechar: () => void
  onCriar: (d: { paciente: PacLite; data_prevista: string; motivo: string }) => Promise<void>
}) {
  const [pacientes, setPacientes] = useState<PacLite[] | null>(null)
  const [paciente, setPaciente] = useState<PacLite | null>(null)
  const [data, setData] = useState(somarDias(hojeISO(), 30))
  const [motivo, setMotivo] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (demo) { setPacientes(PACIENTES_DEMO); return }
    supabase.from('pacientes').select('id, nome, telefone').eq('medico_id', medico.id).order('nome').limit(1000)
      .then(({ data }) => setPacientes(data || []))
  }, [demo, medico.id])

  return (
    <Modal titulo="Novo retorno" onClose={onFechar} largura={520}
      rodape={<>
        <Button variant="secondary" onClick={onFechar}>Cancelar</Button>
        <Button disabled={!paciente || !data || data < hojeISO() || salvando}
          onClick={async () => { setSalvando(true); await onCriar({ paciente: paciente!, data_prevista: data, motivo: motivo.trim() }); setSalvando(false) }}>
          {salvando ? 'Salvando…' : 'Criar retorno'}
        </Button>
      </>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Field label="Paciente">
          <EscolherPaciente pacientes={pacientes} valor={paciente} onEscolher={setPaciente} />
        </Field>
        <Field label="Data prevista"><SeletorData valor={data} onChange={setData} /></Field>
        <Field label="Motivo" hint="Aparece no convite enviado ao paciente.">
          <Input aria-label="Motivo" value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Ex.: reavaliar pressão arterial" maxLength={200} />
        </Field>
      </div>
    </Modal>
  )
}

function ModalEditar({ r, onFechar, onSalvar }: { r: Retorno; onFechar: () => void; onSalvar: (data: string, motivo: string) => Promise<void> }) {
  const [data, setData] = useState(r.data_prevista)
  const [motivo, setMotivo] = useState(r.motivo || '')
  const [salvando, setSalvando] = useState(false)
  const mudouData = data !== r.data_prevista
  return (
    <Modal titulo="Editar retorno" onClose={onFechar} largura={500}
      rodape={<>
        <Button variant="secondary" onClick={onFechar}>Cancelar</Button>
        <Button disabled={!data || salvando} onClick={async () => { setSalvando(true); await onSalvar(data, motivo.trim()); setSalvando(false) }}>{salvando ? 'Salvando…' : 'Salvar'}</Button>
      </>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <p className="gc-apoio"><b style={{ color: 'var(--texto)', fontWeight: 600 }}>{r.paciente?.nome || 'Paciente'}</b>, previsto para {fmtDia(r.data_prevista, true)}</p>
        <Field label="Nova data"><SeletorData valor={data} onChange={setData} /></Field>
        <Field label="Motivo"><Input aria-label="Motivo" value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Ex.: reavaliar pressão arterial" maxLength={200} /></Field>
        {mudouData && r.lembrete_enviado_em && (
          <p className="gc-apoio">Um novo convite sai 7 dias antes da nova data.</p>
        )}
      </div>
    </Modal>
  )
}
