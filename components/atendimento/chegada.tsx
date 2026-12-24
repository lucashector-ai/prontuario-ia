'use client'
/**
 * Chegada do paciente, do começo ao fim: achar na agenda de hoje, conferir os dados e confirmar (com a senha, se a clínica usa).
 * Quem não tem horário segue para o Novo atendimento. Usado na Recepção e em Agora.
 */
import { useState } from 'react'
import { ChevronRight, UserCheck, UserPlus } from '@/components/icones'
import { Avatar, Button, Field, Input, Modal, ModalAcoes, SearchInput } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { atualizarPaciente, avisarFila, checkin, type Config, type Fila } from '@/lib/atendimento/cliente'
import { formatarTelefone, prioridadePelaIdade, type Atendimento, type Esperado, type Prioridade } from '@/lib/atendimento/comum'
import { EscolhaPrioridade, ModalSenha, horaCurta } from './partes'
import { NovoAtendimento } from './NovoAtendimento'

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Procura por nome, CPF, telefone ou senha, sem ligar para acento nem pontuação. */
export function casaBusca(busca: string, ...campos: (string | null | undefined)[]) {
  const q = semAcento(busca.trim())
  if (!q) return true
  const dig = q.replace(/\D/g, '')
  return semAcento(campos.filter(Boolean).join(' ')).includes(q) || (dig.length >= 3 && campos.some(c => String(c || '').replace(/\D/g, '').includes(dig)))
}

export type PassoChegada = { tipo: 'lista' } | { tipo: 'conferir'; esperado: Esperado } | { tipo: 'novo'; busca?: string } | { tipo: 'senha'; at: Atendimento }

export function FluxoChegada({ passo, setPasso, fila, config, medicoId, onPronto }: {
  passo: PassoChegada | null
  setPasso: (p: PassoChegada | null) => void
  fila: Fila | null
  config: Config | null
  medicoId?: string
  onPronto?: () => void
}) {
  if (!passo) return null
  const fechar = () => setPasso(null)
  const comSenha = (at: Atendimento) => { setPasso({ tipo: 'senha', at }); avisarFila(); onPronto?.() }
  if (passo.tipo === 'senha') return <ModalSenha at={passo.at} setor={config?.setores.find(s => s.id === passo.at.setor_id)?.nome || null} tv={!!fila?.pecas.tv} onClose={fechar} />
  if (passo.tipo === 'conferir') return <Conferir esperado={passo.esperado} onClose={fechar} onPronto={comSenha} />
  if (!fila) return null
  if (passo.tipo === 'novo') return <NovoAtendimento fila={fila} buscaInicial={passo.busca} medicoInicial={medicoId} onClose={fechar} onSenha={comSenha} />
  return <QuemChegou fila={fila} onClose={fechar} onEscolher={esperado => setPasso({ tipo: 'conferir', esperado })} onNovo={busca => setPasso({ tipo: 'novo', busca })} />
}

function QuemChegou({ fila, onClose, onEscolher, onNovo }: { fila: Fila; onClose: () => void; onEscolher: (e: Esperado) => void; onNovo: (busca: string) => void }) {
  const [busca, setBusca] = useState('')
  const achados = [...fila.esperados].sort((a, b) => a.data_hora.localeCompare(b.data_hora))
    .filter(e => casaBusca(busca, e.paciente?.nome, e.paciente?.cpf, e.paciente?.telefone))
  return (
    <Modal titulo="Quem chegou?" onClose={onClose} largura={500}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <SearchInput value={busca} onChange={setBusca} autoFocus placeholder="Nome, CPF ou telefone" style={{ height: 40 }}
        onKeyDown={e => { if (e.key === 'Enter' && busca.trim()) { e.preventDefault(); achados.length === 1 ? onEscolher(achados[0]) : !achados.length && onNovo(busca.trim()) } }} />
      <div className="chegada-lista" aria-live="polite">
        {achados.map(e => (
          <button key={e.id} type="button" onClick={() => onEscolher(e)}>
            <span className="hora">{horaCurta(e.data_hora)}</span>
            <Avatar nome={e.paciente?.nome || 'Paciente'} size={30} />
            <span className="quem"><b>{e.paciente?.nome || 'Paciente'}</b><span>{[e.medico?.nome, e.motivo].filter(Boolean).join(', ')}</span></span>
            <ChevronRight size={15} aria-hidden color="var(--texto-3)" />
          </button>
        ))}
        {!achados.length && <p>{busca.trim() ? 'Ninguém com esse nome na agenda de hoje. Veja no cadastro ou cadastre agora.' : 'Todos os agendados de hoje já chegaram.'}</p>}
      </div>
      <Button block variant="secondary" size="lg" icon={UserPlus} onClick={() => onNovo(busca.trim())}>Chegou sem horário marcado</Button>
    </Modal>
  )
}

/** Confere os dados que mais mudam (celular, convênio, CPF) e a prioridade. */
function Conferir({ esperado, onClose, onPronto }: { esperado: Esperado; onClose: () => void; onPronto: (a: Atendimento) => void }) {
  const p = esperado.paciente
  const sugerida = prioridadePelaIdade(p?.data_nascimento)
  const [prioridade, setPrioridade] = useState<Prioridade>(sugerida)
  const [telefone, setTelefone] = useState(formatarTelefone(p?.telefone))
  const [convenio, setConvenio] = useState(p?.convenio || '')
  const [cpf, setCpf] = useState(p?.cpf || '')
  const [salvando, setSalvando] = useState(false)

  const confirmarChegada = async () => {
    setSalvando(true)
    try {
      if (p?.id) {
        const mudou: Record<string, string> = {}
        if (telefone.replace(/\D/g, '') !== formatarTelefone(p.telefone).replace(/\D/g, '')) mudou.telefone = telefone
        if (convenio.trim() !== (p.convenio || '')) mudou.convenio = convenio.trim()
        if (cpf.replace(/\D/g, '') !== String(p.cpf || '').replace(/\D/g, '')) mudou.cpf = cpf
        if (Object.keys(mudou).length) await atualizarPaciente(p.id, mudou)
      }
      const r = await checkin({ agendamento_id: esperado.id, prioridade })
      onPronto(r.atendimento)
    } catch (e: any) { notificar(e.message, 'erro'); setSalvando(false) }
  }

  return (
    <Modal titulo={`Chegada de ${p?.nome?.split(' ')[0] || 'paciente'}`} onClose={onClose} largura={520}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
        <Avatar nome={p?.nome || 'Paciente'} size={40} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 600 }}>{p?.nome}</div>
          <div style={{ fontSize: 13, color: 'var(--texto-2)' }}>{[horaCurta(esperado.data_hora), esperado.medico?.nome, esperado.motivo].filter(Boolean).join(', ')}</div>
        </div>
      </div>
      <div className="chegada-campos">
        <Field label="Celular"><Input aria-label="Celular" value={telefone} onChange={e => setTelefone(e.target.value)} placeholder="(11) 98765-4321" inputMode="tel" /></Field>
        <Field label="Convênio"><Input aria-label="Convênio" value={convenio} onChange={e => setConvenio(e.target.value)} placeholder="Particular" /></Field>
        <Field label="CPF"><Input aria-label="CPF" value={cpf} onChange={e => setCpf(e.target.value)} placeholder="000.000.000-00" inputMode="numeric" /></Field>
      </div>
      <Field label="Prioridade"><EscolhaPrioridade valor={prioridade} onChange={setPrioridade} sugerida={sugerida} /></Field>
      <ModalAcoes>
        <Button variant="secondary" onClick={onClose}>Voltar</Button>
        <Button icon={UserCheck} onClick={confirmarChegada} disabled={salvando}>{salvando ? 'Confirmando' : 'Confirmar chegada'}</Button>
      </ModalAcoes>
    </Modal>
  )
}

const CSS = `
.chegada-lista { margin: 12px -8px; max-height: min(380px, 48vh); overflow-y: auto; }
.chegada-lista button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 52px; padding: 6px 8px; border: 0; border-radius: 10px; background: none; font: inherit; color: var(--texto); text-align: left; cursor: pointer; }
.chegada-lista button:hover { background: var(--azul-suave); }
.chegada-lista button:focus-visible { outline-offset: -2px; }
.chegada-lista .hora { width: 38px; font-variant-numeric: tabular-nums; color: var(--texto-2); }
.chegada-lista .quem { flex: 1; min-width: 0; } .chegada-lista .quem > * { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.chegada-lista .quem b { font-weight: 500; } .chegada-lista .quem span { font-size: 13px; color: var(--texto-3); }
.chegada-lista p { margin: 0; padding: 18px 8px; font-size: 13.5px; color: var(--texto-2); }
.chegada-campos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-bottom: 16px; }
@media (max-width: 560px) { .chegada-campos { grid-template-columns: minmax(0, 1fr); } }
`
