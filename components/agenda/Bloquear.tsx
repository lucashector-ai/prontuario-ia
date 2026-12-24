'use client'
/** Janela de bloquear horário, dia ou período. */
import { Button, Checkbox, Chip, Field, Input, Modal, SegmentedControl, Select } from '@/components/ui'
import { DIAS_SEMANA_CURTOS } from '@/components/confirmacoes/modelos'
import { DIAS_ESPERA } from './comum'

export const BLOQUEIO_VAZIO = {
  medico_id: '', tipo: 'horario' as 'horario' | 'dia' | 'periodo', data: '', hora_inicio: '12:00', hora_fim: '13:00', data_inicio: '', data_fim: '', motivo: '', recorrente: false, dias_semana: [] as string[],
}
export type FormBloqueio = typeof BLOQUEIO_VAZIO

export function Bloquear({ f, setF, profissionais, salvando, onSalvar, onClose }: { f: FormBloqueio; setF: (f: FormBloqueio) => void; profissionais: any[]; salvando: boolean; onSalvar: () => void; onClose: () => void }) {
  const mudar = (c: Partial<FormBloqueio>) => setF({ ...f, ...c })
  const par: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 12 }
  return (
    <Modal titulo="Bloquear horário" onClose={onClose} largura={480}
      rodape={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={onSalvar} disabled={salvando}>{salvando ? 'Bloqueando…' : 'Bloquear'}</Button></>}>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 16 }}>
        <p style={{ margin: 0, color: 'var(--texto-2)' }}>O horário aparece bloqueado na agenda e a equipe é avisada antes de marcar nele.</p>
        <Field label="Profissional">
          <Select aria-label="Profissional" value={f.medico_id} onChange={e => mudar({ medico_id: e.target.value })}>
            <option value="">Escolher profissional</option>
            {profissionais.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </Select>
        </Field>
        <Field label="O que bloquear">
          <SegmentedControl stretch value={f.tipo} onChange={v => mudar({ tipo: v })} options={[{ value: 'horario', label: 'Horário' }, { value: 'dia', label: 'Dia inteiro' }, { value: 'periodo', label: 'Vários dias' }]} />
        </Field>
        {f.tipo !== 'periodo' && <Field label="Data"><Input aria-label="Data" type="date" value={f.data} onChange={e => mudar({ data: e.target.value })} /></Field>}
        {f.tipo === 'horario' && (
          <div style={par}>
            <Field label="Das"><Input aria-label="Das" type="time" value={f.hora_inicio} onChange={e => mudar({ hora_inicio: e.target.value })} /></Field>
            <Field label="Até"><Input aria-label="Até" type="time" value={f.hora_fim} onChange={e => mudar({ hora_fim: e.target.value })} /></Field>
          </div>
        )}
        {f.tipo === 'periodo' && (
          <div style={par}>
            <Field label="De"><Input aria-label="De" type="date" value={f.data_inicio} onChange={e => mudar({ data_inicio: e.target.value })} /></Field>
            <Field label="Até"><Input aria-label="Até" type="date" value={f.data_fim} onChange={e => mudar({ data_fim: e.target.value })} /></Field>
          </div>
        )}
        <Field label="Motivo (opcional)"><Input aria-label="Motivo" value={f.motivo} onChange={e => mudar({ motivo: e.target.value })} placeholder="Ex.: almoço, reunião, férias" /></Field>
        {f.tipo !== 'periodo' && (
          <div style={{ display: 'grid', gap: 12 }}>
            <Checkbox checked={f.recorrente} onChange={v => mudar({ recorrente: v })} label="Repetir toda semana" />
            {f.recorrente && (
              <div role="group" aria-label="Dias da semana" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {DIAS_ESPERA.map(String).map(d => <Chip key={d} ativo={f.dias_semana.includes(d)} onClick={() => mudar({ dias_semana: f.dias_semana.includes(d) ? f.dias_semana.filter(x => x !== d) : [...f.dias_semana, d] })}>{DIAS_SEMANA_CURTOS[Number(d)]}</Chip>)}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}
