'use client'
/** Cadastro de paciente: só o nome é obrigatório. Ao salvar, abre a ficha. */
import { useState } from 'react'
import { Button, Chip, Field, Input, Modal, ModalAcoes, SegmentedControl, Select } from '@/components/ui'
import { CONVENIOS, normalizarConvenio } from '@/lib/convenios'
import { avisoDemo } from '@/lib/demo'
import { comTratamento, formatarCPF, formatarTelefone } from './formatos'

const VAZIO = { nome: '', data_nascimento: '', sexo: '', telefone: '', email: '', cpf: '', convenio: '', convenio_outro: '', medico_id: '' }

export function NovoPaciente({ medicoId, medicos, demo, onFechar, onCriado }: {
  medicoId: string; medicos: { id: string; nome: string }[]; demo: boolean; onFechar: () => void; onCriado: (id: string) => void
}) {
  const [f, setF] = useState(VAZIO)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const muda = (k: keyof typeof VAZIO, v: string) => setF(a => ({ ...a, [k]: v }))

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    if (demo) { onFechar(); avisoDemo('Demonstração: o paciente não foi cadastrado.'); return }
    setSalvando(true); setErro('')
    try {
      const r = await fetch('/api/pacientes', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: f.nome, data_nascimento: f.data_nascimento || null, sexo: f.sexo || null, telefone: f.telefone || null, email: f.email || null, cpf: f.cpf || null,
          convenio: (f.convenio === 'Outro' ? (f.convenio_outro.trim() ? normalizarConvenio(f.convenio_outro) : 'Outro') : f.convenio) || null, medico_id: f.medico_id || medicoId || null,
        }),
      })
      const d = await r.json().catch(() => ({}))
      if (!d.paciente) throw new Error(d.error)
      onCriado(d.paciente.id)
    } catch (x: any) { setErro(x.message && !/fetch/i.test(x.message) ? x.message : 'O cadastro não foi salvo. Confira a conexão e tente de novo.') }
    finally { setSalvando(false) }
  }

  return (
    <Modal titulo="Novo paciente" largura={540} onClose={onFechar}>
      <form onSubmit={salvar} style={{ display: 'grid', gap: 14 }}>
        <Field label="Nome completo"><Input required value={f.nome} onChange={e => muda('nome', e.target.value)} placeholder="Como está no documento" aria-label="Nome completo" autoFocus /></Field>
        <div className="pac-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="CPF"><Input value={f.cpf} onChange={e => muda('cpf', formatarCPF(e.target.value))} placeholder="000.000.000-00" inputMode="numeric" maxLength={14} aria-label="CPF" /></Field>
          <Field label="Data de nascimento"><Input type="date" value={f.data_nascimento} onChange={e => muda('data_nascimento', e.target.value)} aria-label="Data de nascimento" /></Field>
          <Field label="Telefone"><Input value={f.telefone} onChange={e => muda('telefone', formatarTelefone(e.target.value))} placeholder="(11) 90000-0000" inputMode="tel" maxLength={15} aria-label="Telefone" /></Field>
          <Field label="Email"><Input type="email" value={f.email} onChange={e => muda('email', e.target.value)} placeholder="nome@exemplo.com" aria-label="Email" /></Field>
        </div>
        <Field label="Sexo"><SegmentedControl options={['Feminino', 'Masculino', 'Outro']} value={f.sexo} onChange={v => muda('sexo', f.sexo === v ? '' : v)} /></Field>
        <Field label="Convênio">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {CONVENIOS.map(c => <Chip key={c} ativo={f.convenio === c} onClick={() => setF(a => ({ ...a, convenio: a.convenio === c ? '' : c, convenio_outro: '' }))}>{c}</Chip>)}
          </div>
        </Field>
        {f.convenio === 'Outro' && <Field label="Qual convênio?"><Input value={f.convenio_outro} onChange={e => muda('convenio_outro', e.target.value)} placeholder="Nome do convênio" aria-label="Nome do convênio" /></Field>}
        {medicos.length > 0 && (
          <Field label="Médico que acompanha">
            <Select value={f.medico_id} onChange={e => muda('medico_id', e.target.value)} aria-label="Médico que acompanha">
              <option value="">Definir no primeiro atendimento</option>
              {medicos.map(m => <option key={m.id} value={m.id}>{comTratamento(m.nome)}</option>)}
            </Select>
          </Field>
        )}
        {erro && <p className="gc-erro" role="alert">{erro}</p>}
        <ModalAcoes>
          <Button type="button" variant="secondary" onClick={onFechar}>Cancelar</Button>
          <Button type="submit" disabled={salvando}>{salvando ? 'Cadastrando…' : 'Cadastrar e abrir ficha'}</Button>
        </ModalAcoes>
      </form>
    </Modal>
  )
}
