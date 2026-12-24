'use client'
/**
 * Minha clínica → Salas e equipamentos: tipo e local de cada sala (as salas são os consultórios da
 * aba Recepção e painel), equipamentos fixos ou móveis, manutenção e a sala padrão de cada profissional.
 * A agenda usa isso para escolher sala e equipamento livres e impedir conflitos.
 */
import { useCallback, useEffect, useState } from 'react'
import { DoorOpen, Trash2 } from '@/components/icones'
import { Badge, Button, EmptyState, Field, IconButton, Input, Modal, Select } from '@/components/ui'
import { Bloco, EsqueletoConfig, Painel } from '@/components/configuracoes/base'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { supabase } from '@/lib/supabase'
import { FILTRO_APOIO } from '@/lib/cargos'
import { ehDemo, avisoDemo } from '@/lib/demo'

export const TIPOS_SALA = [
  { value: 'consultorio', label: 'Consultório' },
  { value: 'procedimentos', label: 'Sala de procedimentos' },
  { value: 'exames', label: 'Sala de exames' },
  { value: 'imagem', label: 'Imagem (ultrassom, raio-x)' },
  { value: 'triagem', label: 'Triagem' },
]

type Dados = {
  salas: { id: string; nome: string; setor_id: string; tipo: string; descricao_local: string | null; ativo: boolean }[]
  setores: { id: string; nome: string }[]
  equipamentos: { id: string; nome: string; tipo: string; consultorio_id: string | null; ativo: boolean }[]
  padroes: { medico_id: string; consultorio_id: string }[]
  manutencoes: { id: string; equipamento_id: string | null; consultorio_id: string | null; periodo: string; observacao: string | null }[]
}

const DEMO: Dados = {
  setores: [{ id: 's1', nome: 'Recepção' }],
  salas: [
    { id: 'c1', nome: 'Consultório 1', setor_id: 's1', tipo: 'consultorio', descricao_local: '1º andar', ativo: true },
    { id: 'c2', nome: 'Consultório 2', setor_id: 's1', tipo: 'consultorio', descricao_local: '1º andar', ativo: true },
    { id: 'c3', nome: 'Sala de procedimentos', setor_id: 's1', tipo: 'procedimentos', descricao_local: '2º andar', ativo: true },
    { id: 'c4', nome: 'Ultrassom', setor_id: 's1', tipo: 'imagem', descricao_local: 'Térreo', ativo: true },
  ],
  equipamentos: [
    { id: 'e1', nome: 'Ultrassom GE Logiq', tipo: 'ultrassom', consultorio_id: 'c4', ativo: true },
    { id: 'e2', nome: 'Eletrocardiógrafo', tipo: 'eletrocardiografo', consultorio_id: null, ativo: true },
    { id: 'e3', nome: 'Laser CO2', tipo: 'laser', consultorio_id: 'c3', ativo: true },
  ],
  padroes: [], manutencoes: [],
}

export function SalasEquipamentos() {
  const demo = ehDemo()
  const [d, setD] = useState<Dados | null>(null)
  const [erro, setErro] = useState(false)
  const [medicos, setMedicos] = useState<{ id: string; nome: string }[]>([])
  const [novoEq, setNovoEq] = useState({ nome: '', tipo: '', consultorio_id: '' })
  const [manut, setManut] = useState<{ equipamento_id?: string; consultorio_id?: string; nome: string } | null>(null)
  const [manIni, setManIni] = useState('')
  const [manFim, setManFim] = useState('')
  const [manObs, setManObs] = useState('')

  const carregar = useCallback(async () => {
    if (demo) { setD(DEMO); setMedicos([{ id: 'm1', nome: 'Dra. Helena Duarte' }, { id: 'm2', nome: 'Dr. Marcos Vieira' }]); return }
    const r = await fetch('/api/salas').catch(() => null)
    if (r?.ok) { setD(await r.json()); setErro(false) } else setErro(true)
    const eu = JSON.parse(localStorage.getItem('clinica_admin') || localStorage.getItem('medico') || 'null')
    if (eu?.clinica_id) {
      const { data } = await supabase.from('medicos').select('id, nome').eq('clinica_id', eu.clinica_id).eq('ativo', true).not('cargo', 'in', FILTRO_APOIO).order('nome')
      setMedicos(data || [])
    }
  }, [demo])
  useEffect(() => { carregar() }, [carregar])

  async function post(corpo: any, ok?: string) {
    if (demo) { avisoDemo(); return false }
    const r = await fetch('/api/salas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) { notificar(j.error || 'Não foi possível salvar.', 'erro'); return false }
    if (ok) notificar(ok)
    carregar()
    return j
  }

  const painel = (conteudo: React.ReactNode) => (
    <Painel titulo="Salas e equipamentos" descricao="A agenda usa estes dados para reservar sala e equipamento livres e impedir conflitos.">{conteudo}</Painel>
  )
  if (!d) return painel(erro
    ? <EmptyState icon={DoorOpen} titulo="As salas não carregaram" descricao="Confira a conexão e tente de novo." acao={<Button variant="secondary" onClick={() => { setErro(false); carregar() }}>Tentar de novo</Button>} />
    : <EsqueletoConfig />)
  if (!d.salas.length) return painel(
    <EmptyState icon={DoorOpen} titulo="Nenhuma sala cadastrada" descricao="As salas são os consultórios de Recepção e painel. Cadastre-os lá e volte aqui para dizer o tipo de cada sala e os equipamentos." />
  )
  const nomeSala = (id: string | null) => d.salas.find(s => s.id === id)?.nome
  const emManutencao = (e: { id: string }) => d.manutencoes.find(m => m.equipamento_id === e.id)

  const abrirManutencao = (e: { id: string; nome: string }) => {
    setManut({ equipamento_id: e.id, nome: e.nome })
    const agora = new Date(); agora.setMinutes(0, 0, 0)
    setManIni(paraLocal(agora)); setManFim(paraLocal(new Date(agora.getTime() + 4 * 3600000))); setManObs('')
  }

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        .sal-sala { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr) minmax(0,1fr); gap: 8px 16px; align-items: center; min-height: 50px; padding: 6px 0; border-bottom: 1px solid var(--linha); font-size: 13.5px; }
        .sal-sala:last-child { border-bottom: 0; }
        .sal-novo { display: grid; grid-template-columns: minmax(0,1.2fr) minmax(0,1fr) minmax(0,1.1fr) auto; gap: 12px; align-items: end; }
        .sal-novo button { height: 38px; }
        @media (max-width: 760px) { .sal-sala { grid-template-columns: repeat(2,minmax(0,1fr)); padding: 12px 0; } .sal-sala > :first-child { grid-column: 1 / -1; } .sal-novo { grid-template-columns: minmax(0,1fr); } }
      ` }} />
      {painel(<>
        <Bloco titulo="Salas" descricao="O tipo diz quais procedimentos cabem em cada sala. O local aparece para a equipe.">
          <div>
            {d.salas.map(s => (
              <div key={s.id} className="sal-sala">
                <span style={{ fontWeight: 500, color: s.ativo ? undefined : 'var(--texto-3)' }}>{s.nome}{s.ativo ? '' : ' (inativa)'}</span>
                <Select aria-label={`Tipo de ${s.nome}`} value={s.tipo} onChange={e => post({ acao: 'sala', id: s.id, tipo: e.target.value, descricao_local: s.descricao_local }, 'Sala atualizada')}>
                  {TIPOS_SALA.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </Select>
                <Input aria-label={`Local de ${s.nome}`} defaultValue={s.descricao_local || ''} placeholder="Local, ex.: 2º andar" onBlur={e => { if (e.target.value !== (s.descricao_local || '')) post({ acao: 'sala', id: s.id, tipo: s.tipo, descricao_local: e.target.value }, 'Sala atualizada') }} />
              </div>
            ))}
          </div>
        </Bloco>

        <Bloco titulo="Equipamentos" descricao={'O procedimento pede pelo tipo, por exemplo "laser", e a agenda reserva um equipamento livre desse tipo.'}>
          <div className="cfg-lista">
            {!d.equipamentos.length && <p className="cfg-apoio">Nenhum equipamento cadastrado.</p>}
            {d.equipamentos.map(e => {
              const m = emManutencao(e)
              return (
                <div key={e.id} className="cfg-linha" style={{ flexWrap: 'wrap' }}>
                  <span className="corpo" style={{ flexBasis: 180 }}><span className="nome">{e.nome}</span><small>{e.tipo}, {e.consultorio_id ? `fica em ${nomeSala(e.consultorio_id) || 'uma sala'}` : 'móvel'}{m?.observacao ? `. ${m.observacao}` : ''}</small></span>
                  {m && <Badge tone="warning" dot>Em manutenção</Badge>}
                  {m
                    ? <button type="button" className="cfg-link" onClick={() => post({ acao: 'fim_manutencao', id: m.id }, 'Equipamento liberado')}>Liberar</button>
                    : <button type="button" className="cfg-link" onClick={() => abrirManutencao(e)}>Pôr em manutenção</button>}
                  <IconButton icon={Trash2} title="Excluir" aria-label={`Excluir ${e.nome}`} onClick={async () => { if (await confirmar({ titulo: `Excluir ${e.nome}?`, mensagem: 'As reservas futuras deste equipamento são apagadas.', confirmar: 'Excluir', perigo: true })) post({ acao: 'excluir_equipamento', id: e.id }, 'Equipamento excluído') }} />
                </div>
              )
            })}
          </div>
          <form className="sal-novo" onSubmit={async ev => { ev.preventDefault(); if (await post({ acao: 'equipamento', ...novoEq }, 'Equipamento adicionado')) setNovoEq({ nome: '', tipo: '', consultorio_id: '' }) }}>
            <Field label="Novo equipamento"><Input aria-label="Nome do equipamento" value={novoEq.nome} onChange={e => setNovoEq(v => ({ ...v, nome: e.target.value }))} placeholder="Ex.: Laser CO2" /></Field>
            <Field label="Tipo"><Input aria-label="Tipo do equipamento" value={novoEq.tipo} onChange={e => setNovoEq(v => ({ ...v, tipo: e.target.value }))} placeholder="Ex.: laser" list="tipos-equip" /></Field>
            <Field label="Fica em">
              <Select aria-label="Sala do equipamento" value={novoEq.consultorio_id} onChange={e => setNovoEq(v => ({ ...v, consultorio_id: e.target.value }))}>
                <option value="">Móvel (qualquer sala)</option>
                {d.salas.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
              </Select>
            </Field>
            <Button type="submit" variant="secondary">Adicionar</Button>
            <datalist id="tipos-equip">{Array.from(new Set(d.equipamentos.map(e => e.tipo))).map(t => <option key={t} value={t} />)}</datalist>
          </form>
        </Bloco>

        {medicos.length > 0 && (
          <Bloco titulo="Sala padrão de cada profissional" descricao="As consultas comuns reservam essa sala quando ela está livre.">
            <div>
              {medicos.map(m => (
                <div key={m.id} className="sal-sala" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
                  <span style={{ fontWeight: 500, gridColumn: 'auto' }}>{m.nome}</span>
                  <Select aria-label={`Sala padrão de ${m.nome}`} value={d.padroes.find(p => p.medico_id === m.id)?.consultorio_id || ''} onChange={e => post({ acao: 'padrao', medico_id: m.id, consultorio_id: e.target.value || null }, 'Sala padrão salva')}>
                    <option value="">Sem sala padrão</option>
                    {d.salas.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
                  </Select>
                </div>
              ))}
            </div>
          </Bloco>
        )}
      </>)}

      {manut && (
        <Modal titulo={`Manutenção de ${manut.nome}`} onClose={() => setManut(null)} largura={460}
          rodape={<><Button variant="secondary" onClick={() => setManut(null)}>Cancelar</Button>
            <Button onClick={async () => {
              const j = await post({ acao: 'manutencao', equipamento_id: manut.equipamento_id, consultorio_id: manut.consultorio_id, inicio: new Date(manIni).toISOString(), fim: new Date(manFim).toISOString(), observacao: manObs })
              if (j) { notificar(j.afetados ? `Em manutenção. ${j.afetados} agendamento${j.afetados > 1 ? 's' : ''} afetado${j.afetados > 1 ? 's' : ''}: a recepção foi avisada no sino.` : 'Em manutenção.'); setManut(null) }
            }}>Pôr em manutenção</Button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <Field label="De"><Input type="datetime-local" value={manIni} onChange={e => setManIni(e.target.value)} /></Field>
            <Field label="Até"><Input type="datetime-local" value={manFim} onChange={e => setManFim(e.target.value)} /></Field>
          </div>
          <div style={{ marginTop: 12 }}><Field label="Motivo (opcional)"><Input value={manObs} onChange={e => setManObs(e.target.value)} placeholder="Ex.: revisão técnica" /></Field></div>
          <p className="cfg-apoio" style={{ marginTop: 12 }}>Agendamentos que usariam este equipamento no período perdem a reserva e a recepção recebe um aviso para remarcar ou trocar.</p>
        </Modal>
      )}
    </>
  )
}

function paraLocal(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
