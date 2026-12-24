'use client'
/** Janelas da ficha: editar cadastro e agendar consulta. */
import { useState } from 'react'
import { Button, Drawer, Field, Input, Modal, ModalAcoes, Select, Textarea } from '@/components/ui'

const CAMPOS: [string, string][] = [['nome', 'Nome'], ['cpf', 'CPF'], ['telefone', 'Telefone'], ['email', 'Email'], ['endereco', 'Endereço'], ['convenio', 'Convênio'], ['nr_carteirinha', 'Número da carteirinha']]
const CLINICOS: [string, string, string][] = [['alergias', 'Alergias', 'Uma por linha. Ex.: Dipirona'], ['comorbidades', 'Problemas ativos', 'Ex.: Hipertensão arterial'], ['medicamentos_uso', 'Medicamentos em uso', 'Nome, dose e horário. Um por linha']]

export function EditarCadastro({ paciente, salvando, erro, onFechar, onSalvar }: { paciente: any; salvando: boolean; erro: string; onFechar: () => void; onSalvar: (f: any) => void }) {
  const [f, setF] = useState<any>(paciente)
  // Só o que mudou aqui: mandar a linha toda desfaria o que outra pessoa salvou enquanto isso
  const salvar = () => {
    const mudou = [...CLINICOS, ...CAMPOS].map(([k]) => k).filter(k => (f[k] ?? '') !== (paciente[k] ?? ''))
    if (mudou.length) onSalvar(Object.fromEntries(mudou.map(k => [k, f[k]]))); else onFechar()
  }
  const muda = (k: string, v: string) => setF((a: any) => ({ ...a, [k]: v }))
  return (
    <Drawer titulo="Editar cadastro" onClose={onFechar} rodape={<><Button variant="secondary" onClick={onFechar}>Cancelar</Button><Button type="submit" form="ficha-editar" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</Button></>}>
      <form id="ficha-editar" onSubmit={e => { e.preventDefault(); salvar() }} style={{ display: 'grid', gap: 14 }}>
        {CLINICOS.map(([k, l, dica]) => <Field key={k} label={l}><Textarea value={f[k] || ''} onChange={e => muda(k, e.target.value)} placeholder={dica} aria-label={l} style={{ minHeight: 68 }} /></Field>)}
        {CAMPOS.map(([k, l]) => <Field key={k} label={l}><Input required={k === 'nome'} value={f[k] || ''} onChange={e => muda(k, e.target.value)} aria-label={l} /></Field>)}
        {erro && <p className="gc-erro" role="alert">{erro}</p>}
      </form>
    </Drawer>
  )
}

export type NovoAgendamento = { data_hora: string; tipo: string; motivo: string; observacoes: string }
export function AgendarConsulta({ nome, salvando, erro, onFechar, onSalvar }: { nome: string; salvando: boolean; erro: string; onFechar: () => void; onSalvar: (f: NovoAgendamento) => void }) {
  const [f, setF] = useState<NovoAgendamento>({ data_hora: '', tipo: 'consulta', motivo: '', observacoes: '' })
  const muda = (k: keyof NovoAgendamento, v: string) => setF(a => ({ ...a, [k]: v }))
  return (
    <Modal titulo={`Agendar ${nome}`} largura={460} onClose={onFechar}>
      <form onSubmit={e => { e.preventDefault(); onSalvar(f) }} style={{ display: 'grid', gap: 14 }}>
        <Field label="Data e hora"><Input type="datetime-local" required value={f.data_hora} onChange={e => muda('data_hora', e.target.value)} aria-label="Data e hora" /></Field>
        <Field label="Tipo">
          <Select value={f.tipo} onChange={e => muda('tipo', e.target.value)} aria-label="Tipo">
            <option value="consulta">Consulta</option><option value="retorno">Retorno</option><option value="exame">Exame</option><option value="urgencia">Urgência</option>
          </Select>
        </Field>
        <Field label="Motivo"><Input value={f.motivo} onChange={e => muda('motivo', e.target.value)} placeholder="Ex.: dor de cabeça" aria-label="Motivo" /></Field>
        <Field label="Observações"><Textarea value={f.observacoes} onChange={e => muda('observacoes', e.target.value)} aria-label="Observações" style={{ minHeight: 64 }} /></Field>
        {erro && <p className="gc-erro" role="alert">{erro}</p>}
        <ModalAcoes><Button type="button" variant="secondary" onClick={onFechar}>Cancelar</Button><Button type="submit" disabled={salvando}>{salvando ? 'Agendando…' : 'Agendar'}</Button></ModalAcoes>
      </form>
    </Modal>
  )
}
