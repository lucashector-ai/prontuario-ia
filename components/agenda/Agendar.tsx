'use client'
/** Janela de marcar ou editar um horário. */
import { Copy, DoorOpen, MessageCircle, Video, X } from '@/components/icones'
import { Button, Chip, Field, Icon, IconButton, Input, Modal, Select, Textarea } from '@/components/ui'
import { fmtHora, paraCampoLocal, TIPOS, TIPOS_MARCAR } from './comum'

export const FORM_VAZIO = { paciente_id: '', medico_id: '', procedimento_id: '', data_hora: '', tipo: 'consulta', motivo: '', observacoes: '', duracao: '30' }
export type FormAgenda = typeof FORM_VAZIO
export type PlanoSala = { sem_salas?: boolean; sala: { id: string; nome: string } | null; equipamentos: { id: string; nome: string }[]; conflito?: string; livres?: string[] }

const DURACOES = [{ value: '15', label: '15 min' }, { value: '30', label: '30 min' }, { value: '45', label: '45 min' }, { value: '60', label: '1 h' }, { value: '90', label: '1h30' }]

export function Agendar({ editando, teleconsulta, form, setForm, pacientes, profissionais, profissionalFixo, procedimentos, plano, salvando, salaLink, criandoSala, onCriarSala, onRemoverSala, onCopiarSala, onEnviarSala, onSalvar, onClose }: {
  editando: boolean
  teleconsulta?: boolean
  form: FormAgenda
  setForm: (f: (a: FormAgenda) => FormAgenda) => void
  pacientes: any[]
  profissionais: any[]
  /** Médico logado marca só para si: mostra o nome no lugar da lista. */
  profissionalFixo: string | null
  procedimentos: any[]
  plano: PlanoSala | null
  salvando: boolean
  salaLink: string
  criandoSala: boolean
  onCriarSala: () => void
  onRemoverSala: () => void
  onCopiarSala: () => void
  onEnviarSala: () => void
  onSalvar: (e: React.FormEvent) => void
  onClose: () => void
}) {
  const mudar = (c: Partial<FormAgenda>) => setForm(f => ({ ...f, ...c }))
  const dur = String(form.duracao || '30')
  const duracoes = DURACOES.some(o => o.value === dur) ? DURACOES : [...DURACOES, { value: dur, label: dur + ' min' }].sort((a, b) => Number(a.value) - Number(b.value))
  const recursos = plano ? [plano.sala?.nome, ...plano.equipamentos.map(e => e.nome)].filter(Boolean).join(', ') : ''
  return (
    <Modal titulo={editando ? 'Editar horário' : teleconsulta ? 'Agendar teleconsulta' : 'Agendar'} onClose={onClose} largura={540}>
      <form onSubmit={onSalvar} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 16 }}>
        <Field label="Paciente" hint={!form.paciente_id ? 'Sem paciente, o horário entra como encaixe.' : undefined}>
          <Select aria-label="Paciente" value={form.paciente_id} onChange={e => mudar({ paciente_id: e.target.value })}>
            <option value="">Escolher paciente</option>
            {pacientes.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </Select>
        </Field>

        <Field label="Tipo">
          <div role="group" aria-label="Tipo" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {TIPOS_MARCAR.map(k => (
              <Chip key={k} ativo={form.tipo === k} onClick={() => mudar({ tipo: k })}>
                <span aria-hidden style={{ width: 10, height: 10, borderRadius: 3, background: TIPOS[k].marca }} />{TIPOS[k].label}
              </Chip>
            ))}
          </div>
        </Field>

        <Field label="Data e hora">
          <Input aria-label="Data e hora" type="datetime-local" required value={form.data_hora} onChange={e => mudar({ data_hora: e.target.value })} />
        </Field>
        <Field label="Duração">
          <div role="group" aria-label="Duração" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {duracoes.map(o => <Chip key={o.value} ativo={dur === o.value} onClick={() => mudar({ duracao: o.value })}>{o.label}</Chip>)}
          </div>
        </Field>

        <Field label="Profissional">
          {profissionalFixo !== null ? <Input aria-label="Profissional" value={profissionalFixo} readOnly style={{ background: 'var(--bg-muted)' }} /> : (
            <Select aria-label="Profissional" value={form.medico_id} onChange={e => mudar({ medico_id: e.target.value })}>
              <option value="">Escolher profissional</option>
              {profissionais.map((m: any) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </Select>
          )}
        </Field>

        {procedimentos.length > 0 && (
          <Field label="Procedimento">
            <Select aria-label="Procedimento" value={form.procedimento_id} onChange={e => {
              const proc = procedimentos.find((p: any) => p.id === e.target.value)
              // O procedimento traz a própria duração, quando cadastrada
              mudar({ procedimento_id: e.target.value, ...(proc?.duracao ? { duracao: String(proc.duracao) } : {}) })
            }}>
              <option value="">Nenhum</option>
              {procedimentos.map((p: any) => <option key={p.id} value={p.id}>{[p.nome, p.duracao && `${p.duracao} min`, p.valor && 'R$ ' + Number(p.valor).toFixed(2).replace('.', ',')].filter(Boolean).join(', ')}</option>)}
            </Select>
          </Field>
        )}

        <div aria-live="polite" style={{ display: plano?.conflito || recursos ? 'block' : 'none' }}>
          {plano?.conflito ? (
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--atencao-fundo)', fontSize: 13, color: 'var(--texto-2)' }}>
              <b style={{ display: 'block', fontWeight: 600, color: 'var(--atencao)' }}>Sala ou equipamento ocupado</b>
              {plano.conflito.split(' Horários livres:')[0]}
              {!!plano.livres?.length && (
                <div style={{ marginTop: 10 }}>
                  <div style={{ marginBottom: 6 }}>Horários livres</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {plano.livres.map(l => <Chip key={l} onClick={() => mudar({ data_hora: paraCampoLocal(new Date(l)) })}>{fmtHora(new Date(l))}</Chip>)}
                  </div>
                </div>
              )}
            </div>
          ) : recursos ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--texto-2)' }}><Icon icon={DoorOpen} size={17} color="var(--icone)" />{recursos}, reserva feita ao salvar</div>
          ) : null}
        </div>

        <Field label="Motivo">
          <Input aria-label="Motivo" value={form.motivo} onChange={e => mudar({ motivo: e.target.value })} placeholder="Ex.: consulta de rotina, dor abdominal" />
        </Field>
        <Field label="Observações">
          <Textarea aria-label="Observações" value={form.observacoes} onChange={e => mudar({ observacoes: e.target.value })} style={{ minHeight: 64, resize: 'none' }} />
        </Field>

        {!editando && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: 12, border: '1px solid var(--border-default)', borderRadius: 10 }}>
            <Icon icon={Video} size={19} color="var(--icone)" />
            <div style={{ flex: '1 1 180px', minWidth: 0 }}>
              <div style={{ fontWeight: 500 }}>{salaLink ? 'Sala de vídeo criada' : 'Atendimento por vídeo'}</div>
              <div style={{ fontSize: 12.5, color: 'var(--texto-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: salaLink ? 'nowrap' : undefined }}>{salaLink || 'Crie a sala para o paciente entrar pelo link.'}</div>
            </div>
            {!salaLink ? <Button type="button" variant="secondary" size="sm" disabled={criandoSala} onClick={onCriarSala}>{criandoSala ? 'Criando…' : 'Criar sala'}</Button> : (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <Button type="button" variant="secondary" size="sm" icon={Copy} onClick={onCopiarSala}>Copiar link</Button>
                <Button type="button" variant="secondary" size="sm" icon={MessageCircle} onClick={onEnviarSala}>Enviar por WhatsApp</Button>
                <IconButton icon={X} size={30} onClick={onRemoverSala} aria-label="Remover sala de vídeo" title="Remover sala de vídeo" />
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button type="button" variant="secondary" onClick={onClose}>{editando ? 'Voltar' : 'Cancelar'}</Button>
          <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : editando ? 'Salvar horário' : 'Agendar'}</Button>
        </div>
      </form>
    </Modal>
  )
}
