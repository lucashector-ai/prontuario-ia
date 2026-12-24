'use client'
/**
 * Parte "Confirmações" de Clínica > Mensagens automáticas: liga/desliga os envios automáticos
 * (48h, 24h, 2h, oferta de vaga), edita os modelos com pré-visualização, envia teste
 * e mostra os números dos últimos 30 dias. `?demo=1` usa dados de exemplo e não grava.
 */
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Badge, Button, Field, SegmentedControl, Select, Switch, Textarea } from '@/components/ui'
import { Bloco, EsqueletoConfig } from '@/components/configuracoes/base'
import { notificar } from '@/components/ui/dialogos'
import { ehApoio, FILTRO_APOIO } from '@/lib/cargos'
import {
  BOTOES_CONFIRMACAO_24H, CONFIG_PADRAO, MODELOS_PADRAO, dataHoraSP, preencher, type ConfirmacaoConfig,
} from './modelos'
import { ehDemo } from '@/lib/demo'

type Estatisticas = { enviados: number; confirmados: number; sem_resposta: number; faltas: number; taxa_comparecimento: number | null }
type TipoModelo = '48h' | '24h' | '2h'

const ESTAT_DEMO: Estatisticas = { enviados: 184, confirmados: 121, sem_resposta: 9, faltas: 6, taxa_comparecimento: 94 }
const PLACEHOLDERS = ['{nome}', '{data}', '{hora}', '{medico}', '{clinica}']


export function ConfiguracaoConfirmacoes() {
  const demo = useMemo(ehDemo, [])
  const [medicos, setMedicos] = useState<{ id: string; nome: string; clinica_id?: string }[]>([])
  const [medicoId, setMedicoId] = useState('')
  const [clinicaNome, setClinicaNome] = useState('')
  const [config, setConfig] = useState<ConfirmacaoConfig>(CONFIG_PADRAO)
  const [salvo, setSalvo] = useState<ConfirmacaoConfig>(CONFIG_PADRAO)
  const [estat, setEstat] = useState<Estatisticas | null>(null)
  const [temWhatsapp, setTemWhatsapp] = useState(true)
  const [aviso, setAviso] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [enviandoTeste, setEnviandoTeste] = useState(false)
  const [tipo, setTipo] = useState<TipoModelo>('24h')

  // Quem está usando: médico, recepcionista (1º médico da clínica) ou admin (escolhe o médico)
  useEffect(() => {
    (async () => {
      if (demo) {
        setMedicos([{ id: 'demo-medico', nome: 'Dra. Helena Duarte' }, { id: 'demo-medico-2', nome: 'Dr. Marcos Vieira' }]); setMedicoId('demo-medico'); setClinicaNome('Clínica Bem Viver')
        return
      }
      const ca = localStorage.getItem('clinica_admin')
      const m = localStorage.getItem('medico')
      let clinicaId: string | undefined
      let lista: any[] = []
      if (ca) {
        clinicaId = JSON.parse(ca).clinica_id
      } else if (m) {
        const p = JSON.parse(m)
        if (ehApoio(p.cargo)) clinicaId = p.clinica_id
        else { lista = [{ id: p.id, nome: p.nome, clinica_id: p.clinica_id }]; clinicaId = p.clinica_id }
      }
      if (!lista.length && clinicaId) {
        const { data } = await supabase.from('medicos').select('id, nome, clinica_id')
          .eq('clinica_id', clinicaId).not('cargo', 'in', FILTRO_APOIO).eq('ativo', true).order('nome')
        lista = data || []
      }
      if (clinicaId) {
        const { data: cl } = await supabase.from('clinicas').select('nome').eq('id', clinicaId).maybeSingle()
        setClinicaNome(cl?.nome || '')
      }
      setMedicos(lista)
      setMedicoId(lista[0]?.id || '')
      if (!lista.length) setCarregando(false)
    })()
  }, [demo])

  useEffect(() => {
    if (!medicoId) return
    if (demo) {
      setConfig(CONFIG_PADRAO); setSalvo(CONFIG_PADRAO); setEstat(ESTAT_DEMO); setCarregando(false)
      return
    }
    setCarregando(true)
    fetch('/api/confirmacoes/config?medico_id=' + medicoId)
      .then(r => r.json())
      .then(d => {
        if (d.config) { setConfig(d.config); setSalvo(d.config) }
        setEstat(d.estatisticas || null)
        setTemWhatsapp(d.tem_whatsapp !== false)
        setAviso(d.aviso || '')
      })
      .catch(() => notificar('As configurações não carregaram. Recarregue a página para tentar de novo.', 'erro'))
      .finally(() => setCarregando(false))
  }, [medicoId, demo])

  const alterado = JSON.stringify(config) !== JSON.stringify(salvo)
  const chaveModelo = `modelo_${tipo}` as const
  const medicoNome = medicos.find(m => m.id === medicoId)?.nome || 'Dra. Helena Duarte'

  const salvar = async () => {
    if (demo) { setSalvo(config); notificar('Demonstração: nada foi gravado.', 'info'); return }
    setSalvando(true)
    try {
      const r = await fetch('/api/confirmacoes/config', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ medico_id: medicoId, ...config }),
      })
      const d = await r.json()
      if (!r.ok) { notificar(d.error || 'Não foi possível salvar. Confira a conexão e tente de novo.', 'erro'); return }
      setConfig(d.config); setSalvo(d.config)
      notificar('Configurações salvas')
    } catch { notificar('Sem conexão com a internet. Confira e tente de novo.', 'erro') }
    finally { setSalvando(false) }
  }

  const enviarTeste = async () => {
    if (demo) { notificar('Demonstração: o teste não foi enviado.', 'info'); return }
    setEnviandoTeste(true)
    try {
      const r = await fetch('/api/confirmacoes/config', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ medico_id: medicoId, acao: 'teste', tipo, modelo: config[chaveModelo] }),
      })
      const d = await r.json()
      if (r.ok) notificar('Teste enviado para o seu WhatsApp')
      else if (d.error === 'sem_telefone') notificar('Cadastre seu celular em Meu perfil para receber o teste', 'info')
      else notificar(d.error || 'O teste não foi enviado. Tente de novo em alguns minutos.', 'erro')
    } catch { notificar('Sem conexão com a internet. Confira e tente de novo.', 'erro') }
    finally { setEnviandoTeste(false) }
  }

  // Pré-visualização: paciente "Maria", com a data relativa ao tipo (amanhã para a 24h)
  const previa = useMemo(() => {
    const d = new Date()
    if (tipo === '48h') d.setDate(d.getDate() + 2)
    if (tipo === '24h') d.setDate(d.getDate() + 1)
    d.setHours(tipo === '2h' ? d.getHours() + 2 : 14, tipo === '2h' ? 0 : 30, 0, 0)
    const { data, hora } = dataHoraSP(d)
    return preencher(config[chaveModelo], { nome: 'Maria', data, hora, medico: medicoNome, clinica: clinicaNome || medicoNome, online: '' })
  }, [config, chaveModelo, tipo, medicoNome, clinicaNome])

  const set = <K extends keyof ConfirmacaoConfig>(k: K, v: ConfirmacaoConfig[K]) => setConfig(c => ({ ...c, [k]: v }))
  const tipoLigado = tipo === '48h' ? config.lembrete_48h : tipo === '24h' ? config.confirmacao_24h : config.lembrete_2h

  if (carregando) return <EsqueletoConfig linhas={6} />
  if (!medicoId) return <p className="cfg-apoio">Nenhum médico ativo na clínica. Cadastre um em Equipe para configurar as confirmações.</p>

  const numeros: [string, string | number][] = estat ? [
    ['Enviadas', estat.enviados], ['Confirmadas', estat.confirmados], ['Sem resposta', estat.sem_resposta], ['Faltas', estat.faltas],
    ['Comparecimento', estat.taxa_comparecimento === null ? 'Sem dados' : `${estat.taxa_comparecimento}%`],
  ] : []

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        .cnf-msg { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 20px; }
        .cnf-campo { padding: 4px 8px; border-radius: 8px; border: 1px solid var(--linha); background: #fff; font: inherit; font-size: 12.5px; color: var(--texto-2); cursor: pointer; }
        .cnf-campo:hover { background: var(--passar); }
        .cnf-previa { border-radius: 12px; background: var(--apagado); padding: 14px; min-width: 0; }
        .cnf-balao { margin-top: 8px; max-width: 94%; background: #fff; border: 1px solid var(--linha); border-radius: 4px 12px 12px 12px; font-size: 13.5px; line-height: 1.5; overflow: hidden; }
        .cnf-balao p { margin: 0; padding: 9px 12px; white-space: pre-wrap; overflow-wrap: anywhere; }
        .cnf-balao div { border-top: 1px solid var(--linha); padding: 8px 12px; text-align: center; font-weight: 500; color: var(--azul-texto); }
        .cnf-num { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 14px 16px; margin: 0; }
        .cnf-num dt { font-size: 13px; color: var(--texto-2); }
        .cnf-num dd { margin: 2px 0 0; font-size: 20px; font-weight: 600; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
        @media (max-width: 760px) { .cnf-campo { min-height: 36px; } }
      ` }} />
      {aviso && <p role="status" style={{ margin: 0, fontSize: 13.5, color: 'var(--atencao)' }}>{aviso}</p>}

      <Bloco titulo="Envios automáticos" descricao="Conferidos a cada 15 minutos. As mensagens só saem entre 8h e 20h, no horário de Brasília."
        acao={temWhatsapp ? <Badge tone="success" dot>WhatsApp conectado</Badge> : <Badge tone="warning" dot>WhatsApp não conectado</Badge>}>
        {medicos.length > 1 && (
          <Field label="Profissional" style={{ maxWidth: 352 }}>
            <Select aria-label="Profissional" value={medicoId} onChange={e => setMedicoId(e.target.value)}>
              {medicos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </Select>
          </Field>
        )}
        <Switch checked={config.lembrete_48h} onChange={v => set('lembrete_48h', v)}
          label="Lembrete 48 horas antes" descricao="Lembra a consulta dois dias antes." />
        <Switch checked={config.confirmacao_24h} onChange={v => set('confirmacao_24h', v)}
          label="Confirmação 24 horas antes" descricao="O paciente responde se vem, se quer remarcar ou se não poderá ir. A resposta atualiza a agenda." />
        <Switch checked={config.lembrete_2h} onChange={v => set('lembrete_2h', v)}
          label="Lembrete 2 horas antes" descricao="Aviso curto no dia, só para consultas que não foram canceladas." />
        <Switch checked={config.oferecer_vaga_lista} onChange={v => set('oferecer_vaga_lista', v)}
          label="Oferecer vaga da lista de espera" descricao="Quando alguém cancela ou falta, a agenda sugere pacientes da lista para o horário que abriu." />
      </Bloco>

      <Bloco titulo="Texto das mensagens" acao={
        <SegmentedControl size="sm" value={tipo} onChange={setTipo}
          options={[{ value: '48h', label: '48 horas' }, { value: '24h', label: '24 horas' }, { value: '2h', label: '2 horas' }]} />
      }>
        <div className="cnf-msg">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
            <Textarea value={config[chaveModelo]} onChange={e => set(chaveModelo, e.target.value)}
              style={{ minHeight: 160 }} maxLength={1000} aria-label={`Texto da mensagem de ${tipo}`} />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span style={{ fontSize: 13, color: 'var(--texto-3)' }}>Inserir</span>
              {PLACEHOLDERS.map(p => <button key={p} type="button" className="cnf-campo" onClick={() => set(chaveModelo, config[chaveModelo] + p)}>{p}</button>)}
            </div>
            {tipo === '24h' && <p className="cfg-apoio">Os botões de resposta são fixos, para a agenda reconhecer a confirmação.</p>}
            {!tipoLigado && <p className="cfg-apoio">Este envio está desligado.</p>}
            <div className="cfg-acoes">
              <Button variant="secondary" size="sm" onClick={enviarTeste} disabled={enviandoTeste}>{enviandoTeste ? 'Enviando' : 'Enviar teste para mim'}</Button>
              {config[chaveModelo] !== MODELOS_PADRAO[chaveModelo] && <Button variant="ghost" size="sm" onClick={() => set(chaveModelo, MODELOS_PADRAO[chaveModelo])}>Voltar ao texto padrão</Button>}
            </div>
          </div>
          <div className="cnf-previa">
            <span style={{ fontSize: 13, color: 'var(--texto-2)' }}>Como o paciente recebe</span>
            <div className="cnf-balao">
              <p>{previa || 'Mensagem vazia'}</p>
              {tipo === '24h' && BOTOES_CONFIRMACAO_24H.map(b => <div key={b}>{b}</div>)}
            </div>
          </div>
        </div>
        <div className="cfg-acoes">
          <Button onClick={salvar} disabled={!alterado || salvando}>{salvando ? 'Salvando' : 'Salvar alterações'}</Button>
          {alterado && <Button variant="secondary" onClick={() => setConfig(salvo)} disabled={salvando}>Descartar</Button>}
        </div>
      </Bloco>

      <Bloco titulo="Últimos 30 dias" descricao="Comparecimento é o número de consultas realizadas dividido por realizadas mais faltas.">
        {estat ? <dl className="cnf-num">{numeros.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl> : <p className="cfg-apoio">Sem dados no período.</p>}
      </Bloco>
    </>
  )
}
