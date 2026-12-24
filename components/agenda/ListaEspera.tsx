'use client'
/** Lista de espera: gaveta com quem aguarda, janela de adicionar e aviso de horário liberado. */
import { Hourglass, Plus, Send, Trash2, TriangleAlert, X } from '@/components/icones'
import { Avatar, Badge, Button, Chip, Drawer, EmptyState, Field, Icon, IconButton, Input, Modal, SegmentedControl, Select } from '@/components/ui'
import { DIAS_SEMANA_CURTOS, PERIODOS } from '@/components/confirmacoes/modelos'
import { diaDaSemana, DIAS_ESPERA, fmtHora, FORM_ESPERA_VAZIO, PRIORIDADES, resumoPreferencias, TIPOS_ESPERA, type Prof } from './comum'

const nomeEspera = (w: any): string => w.pacientes?.nome || w.paciente_nome || w.nome || 'Paciente'

function Pessoa({ w }: { w: any }) {
  const p = Number(w.prioridade) || 0
  return (
    <div style={{ flex: '1 1 170px', minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '2px 10px', flexWrap: 'wrap' }}>
        <span style={{ fontWeight: 500 }}>{nomeEspera(w)}</span>
        {p > 0 && <Badge tone={p === 2 ? 'danger' : 'warning'} dot style={{ fontSize: 12.5 }}>{p === 2 ? 'Urgente' : 'Prioridade alta'}</Badge>}
      </div>
      <div style={{ fontSize: 12.5, color: 'var(--texto-3)' }}>{resumoPreferencias(w)}</div>
      {w.observacao && <div style={{ fontSize: 12.5, color: 'var(--texto-2)' }}>{w.observacao}</div>}
    </div>
  )
}

export function GavetaEspera({ itens, aviso, onAdicionar, onEncaixar, onRemover, onClose }: { itens: any[]; aviso: string; onAdicionar: () => void; onEncaixar: (w: any) => void; onRemover: (w: any) => void; onClose: () => void }) {
  return (
    <Drawer titulo="Lista de espera" onClose={onClose} largura={460} rodape={itens.length ? <Button variant="secondary" icon={Plus} onClick={onAdicionar} disabled={!!aviso}>Adicionar paciente</Button> : undefined}>
      {aviso && <div style={{ display: 'flex', gap: 10, marginBottom: 12, padding: 12, borderRadius: 10, background: 'var(--atencao-fundo)', color: 'var(--atencao)' }}><Icon icon={TriangleAlert} size={17} />{aviso}</div>}
      {!itens.length ? (
        <EmptyState icon={Hourglass} titulo="Ninguém aguardando" descricao="Adicione quem quer um horário antes. Quando alguém cancelar, a agenda sugere quem chamar." acao={<Button icon={Plus} onClick={onAdicionar} disabled={!!aviso}>Adicionar paciente</Button>} />
      ) : (
        <ul className="ag-lista">
          {itens.map(w => (
            <li key={w.id}>
              <Avatar nome={nomeEspera(w)} size={32} />
              <Pessoa w={w} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                {w.status === 'oferecido' && <Badge tone="info" dot style={{ marginRight: 6 }}>Oferecido</Badge>}
                <Button variant="secondary" size="sm" onClick={() => onEncaixar(w)}>Encaixar</Button>
                <IconButton icon={Trash2} size={30} onClick={() => onRemover(w)} aria-label={`Remover ${nomeEspera(w)} da lista`} title="Remover da lista" />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  )
}

export function AdicionarEspera({ f, setF, pacientes, profs, salvando, onSalvar, onClose }: {
  f: typeof FORM_ESPERA_VAZIO; setF: (f: typeof FORM_ESPERA_VAZIO) => void; pacientes: any[]; profs: Prof[]; salvando: boolean; onSalvar: () => void; onClose: () => void
}) {
  const mudar = (c: Partial<typeof FORM_ESPERA_VAZIO>) => setF({ ...f, ...c })
  return (
    <Modal titulo="Adicionar à lista de espera" onClose={onClose} largura={500}
      rodape={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={onSalvar} disabled={salvando}>{salvando ? 'Adicionando…' : 'Adicionar'}</Button></>}>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 16 }}>
        <SegmentedControl stretch value={f.modo} onChange={v => mudar({ modo: v })} options={[{ value: 'paciente', label: 'Paciente cadastrado' }, { value: 'contato', label: 'Novo contato' }]} />
        {f.modo === 'paciente' ? (
          <Field label="Paciente">
            <Select aria-label="Paciente" value={f.paciente_id} onChange={e => {
              const p = pacientes.find((x: any) => x.id === e.target.value)
              mudar({ paciente_id: e.target.value, medico_id: profs.length > 1 && p?.medico_id ? p.medico_id : f.medico_id })
            }}>
              <option value="">Escolher paciente</option>
              {pacientes.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </Select>
          </Field>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <Field label="Nome"><Input aria-label="Nome" value={f.nome} onChange={e => mudar({ nome: e.target.value })} /></Field>
            <Field label="WhatsApp"><Input aria-label="WhatsApp" value={f.telefone} onChange={e => mudar({ telefone: e.target.value })} placeholder="(11) 99999-9999" inputMode="tel" /></Field>
          </div>
        )}
        {profs.length > 1 && <Field label="Profissional"><Select aria-label="Profissional" value={f.medico_id} onChange={e => mudar({ medico_id: e.target.value })}>{profs.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</Select></Field>}
        <Field label="Tipo"><SegmentedControl stretch value={f.tipo} onChange={v => mudar({ tipo: v })} options={TIPOS_ESPERA} /></Field>
        <Field label="Dias preferidos" hint="Sem escolher, vale qualquer dia.">
          <div role="group" aria-label="Dias preferidos" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {DIAS_ESPERA.map(d => <Chip key={d} ativo={f.preferencia_dias.includes(d)} onClick={() => mudar({ preferencia_dias: f.preferencia_dias.includes(d) ? f.preferencia_dias.filter(x => x !== d) : [...f.preferencia_dias, d] })}>{DIAS_SEMANA_CURTOS[d]}</Chip>)}
          </div>
        </Field>
        <Field label="Período"><SegmentedControl stretch value={f.preferencia_periodo} onChange={v => mudar({ preferencia_periodo: v })} options={PERIODOS.map(p => ({ value: p.value as string, label: p.label }))} /></Field>
        <Field label="Prioridade"><SegmentedControl stretch value={f.prioridade} onChange={v => mudar({ prioridade: v })} options={PRIORIDADES} /></Field>
        <Field label="Observação (opcional)"><Input aria-label="Observação" value={f.observacao} onChange={e => mudar({ observacao: e.target.value })} placeholder="Ex.: prefere o primeiro horário" /></Field>
      </div>
    </Modal>
  )
}

/** Alguém cancelou ou faltou: até três pessoas da lista que podem ficar com o horário. */
export function HorarioLiberado({ ag, sugestoes, profissional, oferecendo, onOferecer, onEncaixar, onClose }: { ag: any; sugestoes: any[]; profissional: string; oferecendo: string | null; onOferecer: (w: any) => void; onEncaixar: (w: any) => void; onClose: () => void }) {
  const d = new Date(ag.data_hora)
  return (
    <section className="ag-liberado" role="status" aria-label="Horário liberado">
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 600 }}>Horário liberado</div>
          <div style={{ color: 'var(--texto-2)' }}>{diaDaSemana(d)}, {d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às {fmtHora(d)}{profissional && ` com ${profissional}`}. Quem da lista pode vir:</div>
        </div>
        <IconButton icon={X} size={32} onClick={onClose} aria-label="Fechar" />
      </div>
      <ul className="ag-lista">
        {sugestoes.map(w => (
          <li key={w.id}>
            <Pessoa w={w} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {w.status === 'oferecido' ? <Badge tone="info" dot>Oferecido</Badge> : (
                <Button variant="secondary" size="sm" icon={Send} disabled={oferecendo === w.id || (!w.telefone && !w.paciente_id)} title={!w.telefone && !w.paciente_id ? 'Sem telefone cadastrado' : undefined} onClick={() => onOferecer(w)}>{oferecendo === w.id ? 'Enviando…' : 'Oferecer'}</Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => onEncaixar(w)}>Encaixar</Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export const CSS_LISTAS = `
.ag-lista { list-style: none; margin: 0; padding: 0; } .ag-lista > li { display: flex; align-items: flex-start; flex-wrap: wrap; gap: 8px 12px; padding: 14px 0; border-top: 1px solid var(--linha); } .ag-lista > li:first-child { border-top: 0; padding-top: 4px; }
.ag-liberado { position: fixed; z-index: 150; right: 24px; bottom: 24px; width: 420px; max-width: calc(100vw - 24px); box-sizing: border-box; padding: 16px 16px 6px 20px; background: #fff; border: 1px solid var(--border-default); border-radius: 16px; box-shadow: var(--shadow-lg); display: grid; gap: 10px; }
.ag-liberado .ag-lista > li:first-child { border-top: 1px solid var(--linha); padding-top: 14px; }
@media (max-width: 767px) { .ag-liberado { left: 12px; right: 12px; width: auto; bottom: calc(88px + env(safe-area-inset-bottom, 0px)); } }
`
