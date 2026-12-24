'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { MessageCircle, Mail, X } from '@/components/icones'
import { notificar } from '@/components/ui/dialogos'
import { Badge, Button, Chip, Field, IconButton, Input, SegmentedControl, Switch, Textarea } from '@/components/ui'
import { EsqueletoConfig, Painel } from '@/components/configuracoes/base'
import { avisoDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'

// Demonstração: configuração de exemplo da Sofia (nada é gravado)
const CONFIG_DEMO = {
  ativa: true, autonomia: 'supervisionado', duracao_consulta_padrao: 30, lembrete_teleconsulta_min: 10,
  horario_funcionamento: { seg: '07:00-19:00', ter: '07:00-19:00', qua: '07:00-19:00', qui: '07:00-19:00', sex: '07:00-19:00', sab: '08:00-12:00', dom: null },
  pre_atendimento_ativo: true, pre_atendimento_automatico: false, pre_atendimento_prompt_extra: 'Pergunte se o paciente trouxe exames recentes.',
  preco_consulta: 280, precos_tipos: { 'Consulta cardiológica': 380, 'Eletrocardiograma': 120 },
  relatorio_diario_ativo: true, relatorio_diario_canais: ['whatsapp'], relatorio_diario_horario: '19:00',
  relatorio_email: 'helena.duarte@exemplo.com.br', relatorio_whatsapp: '(11) 90000-0000',
  saudacao: 'Olá! Sou a Sofia, assistente da Clínica Bem Viver. Como posso ajudar?',
  tipos_consulta_aceitos: ['presencial', 'online'],
}

const DIAS = [
  { key: 'seg', label: 'Segunda' },
  { key: 'ter', label: 'Terça' },
  { key: 'qua', label: 'Quarta' },
  { key: 'qui', label: 'Quinta' },
  { key: 'sex', label: 'Sexta' },
  { key: 'sab', label: 'Sábado' },
  { key: 'dom', label: 'Domingo' },
]

type IdSecao = 'comportamento' | 'pre-atendimento' | 'tipos' | 'horarios' | 'precos' | 'saudacao' | 'relatorio'
const SECOES: Array<{ value: IdSecao; label: string }> = [
  { value: 'comportamento', label: 'Comportamento' },
  { value: 'pre-atendimento', label: 'Pré-atendimento' },
  { value: 'tipos', label: 'Tipos de consulta' },
  { value: 'horarios', label: 'Horários' },
  { value: 'precos', label: 'Valores' },
  { value: 'saudacao', label: 'Saudação' },
  { value: 'relatorio', label: 'Relatório' },
]

const FAIXA = /^\s*(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})\s*$/

export function Sofia() {
  const router = useRouter()
  const toast = (texto: string, tipo?: 'error') => notificar(texto, tipo ? 'erro' : 'ok')
  const [medico, setMedico] = useState<any>(null)
  const [config, setConfig] = useState<any>(null)
  const [erro, setErro] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [testando, setTestando] = useState(false)
  const [novoPrecoLabel, setNovoPrecoLabel] = useState('')
  const [novoPrecoValor, setNovoPrecoValor] = useState('')
  const [secaoAtiva, setSecaoAtiva] = useState<IdSecao>('comportamento')
  // Lembra o último horário de cada dia para restaurar ao religar o switch
  const horariosAnteriores = useRef<Record<string, string>>({})

  useEffect(() => {
    if (ehDemo()) { setMedico(MEDICO_DEMO); setConfig(CONFIG_DEMO); return }
    const ca_ = localStorage.getItem('clinica_admin')
    const m = ca_ || localStorage.getItem('medico')
    if (!m) { router.push('/login'); return }
    const med = JSON.parse(m)
    setMedico(med)
    fetch(`/api/sofia/config?medico_id=${med.id}`)
      .then(r => r.json())
      .then(d => d.config ? setConfig(d.config) : setErro(true))
      .catch(() => setErro(true))
  }, [router])

  const salvar = async () => {
    if (!medico || !config) return
    if (ehDemo()) { avisoDemo(); return }
    // O formulário tem abas: um campo inválido escondido travaria o envio sem aviso. Os limites valem aqui.
    const ajustado = {
      ...config,
      lembrete_teleconsulta_min: Math.min(60, Math.max(5, Number(config.lembrete_teleconsulta_min) || 10)),
      duracao_consulta_padrao: Math.max(5, Number(config.duracao_consulta_padrao) || 30),
    }
    setConfig(ajustado); setSalvando(true)
    try {
      const res = await fetch('/api/sofia/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ medico_id: medico.id, ...ajustado }),
      })
      const data = await res.json()
      if (data.error) toast(data.error, 'error')
      else toast('Configurações salvas')
    } catch { toast('Sem conexão com a internet. Confira e tente de novo.', 'error') }
    finally { setSalvando(false) }
  }

  const addPreco = () => {
    if (!novoPrecoLabel.trim() || !novoPrecoValor) return
    setConfig((c: any) => ({
      ...c,
      precos_tipos: { ...(c.precos_tipos || {}), [novoPrecoLabel.trim()]: Number(novoPrecoValor) }
    }))
    setNovoPrecoLabel('')
    setNovoPrecoValor('')
  }

  const removePreco = (k: string) => {
    setConfig((c: any) => {
      const novos = { ...(c.precos_tipos || {}) }
      delete novos[k]
      return { ...c, precos_tipos: novos }
    })
  }

  const enviarTeste = async () => {
    if (!medico) return
    if (ehDemo()) { avisoDemo('Demonstração: nenhuma mensagem foi enviada.'); return }
    setTestando(true)
    try {
      const r = await fetch('/api/sofia/relatorio-diario', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ medico_id: medico.id }) })
      const d = await r.json()
      if (d.error) toast('O relatório não foi enviado. ' + d.error, 'error')
      else toast('Relatório de teste enviado')
    } catch { toast('Sem conexão com a internet. Confira e tente de novo.', 'error') }
    finally { setTestando(false) }
  }

  const cabecalho = { titulo: 'Sofia', descricao: 'A atendente virtual que responde os pacientes no WhatsApp.' }
  if (erro) return <Painel {...cabecalho}><p role="alert" className="cfg-apoio">Não foi possível carregar as configurações da Sofia. Recarregue a página para tentar de novo.</p></Painel>
  if (!medico || !config) return <Painel {...cabecalho}><EsqueletoConfig /></Painel>

  const setHorario = (dia: string, valor: string | null) => setConfig((c: any) => ({
    ...c,
    horario_funcionamento: { ...(c.horario_funcionamento || {}), [dia]: valor || null },
  }))

  return (
    <Painel {...cabecalho} acao={<Badge tone={config.ativa ? 'success' : 'neutral'} dot>{config.ativa ? (config.autonomia === 'auto' ? 'Ativa, responde sozinha' : 'Ativa, com a sua confirmação') : 'Desligada'}</Badge>}>
      <SegmentedControl value={secaoAtiva} onChange={setSecaoAtiva} options={SECOES} />
      <form style={{ display: 'flex', flexDirection: 'column', gap: 20 }} noValidate onSubmit={e => { e.preventDefault(); salvar() }}>
        <Secao aberta={secaoAtiva === 'comportamento'} titulo="Comportamento" descricao="Se a Sofia responde e quanto ela decide sozinha.">
          <Linha>
            <Switch label="Sofia ativa" descricao="Quando desligada, a Sofia não responde no WhatsApp"
              checked={!!config.ativa} onChange={v => setConfig({ ...config, ativa: v })} />
          </Linha>
          <Field label="Autonomia" style={{ marginTop: 14 }}>
            <div className="cfg-opcoes">
              {[['auto', 'Automática', 'A Sofia age sozinha'], ['supervisionado', 'Supervisionada', 'Você confirma cada ação']].map(([v, t, d]) => (
                <button key={v} type="button" className="cfg-opcao" aria-pressed={config.autonomia === v} onClick={() => setConfig({ ...config, autonomia: v })}><b>{t}</b><span>{d}</span></button>
              ))}
            </div>
          </Field>
        </Secao>

        <Secao aberta={secaoAtiva === 'pre-atendimento'} titulo="Pré-atendimento" descricao="A Sofia coleta informações antes da consulta.">
          <Linha>
            <Switch label="Pré-atendimento ativo" descricao="A Sofia pode fazer perguntas ao paciente antes da consulta"
              checked={!!config.pre_atendimento_ativo} onChange={v => setConfig({ ...config, pre_atendimento_ativo: v })} />
          </Linha>
          <Linha>
            <Switch label="Oferecer logo após o agendamento" descricao="Quando a consulta é marcada, a Sofia pergunta se pode fazer o pré-atendimento"
              checked={!!config.pre_atendimento_automatico} onChange={v => setConfig({ ...config, pre_atendimento_automatico: v })} />
          </Linha>
          <Field label="Instruções extras para a IA gerar perguntas" hint='Ex.: "sempre pergunte sobre ciclo menstrual para consultas ginecológicas"' style={{ marginTop: 14 }}>
            <Textarea
              value={config.pre_atendimento_prompt_extra || ''}
              onChange={e => setConfig({ ...config, pre_atendimento_prompt_extra: e.target.value })}
              rows={3}
            />
          </Field>
        </Secao>

        <Secao aberta={secaoAtiva === 'tipos'} titulo="Tipos de consulta oferecidos" descricao="A Sofia pergunta ao paciente qual ele prefere.">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {([['presencial', 'Presencial'], ['online', 'Online'], ['hibrido', 'Híbrido']] as const).map(([tipo, label]) => {
              const tipos: string[] = config.tipos_consulta_aceitos || ['presencial']
              const ativo = tipos.includes(tipo)
              return (
                <Chip key={tipo} ativo={ativo}
                  onClick={() => {
                    const novos = ativo ? tipos.filter(t => t !== tipo) : [...tipos, tipo]
                    if (novos.length === 0) return
                    setConfig({ ...config, tipos_consulta_aceitos: novos })
                  }}>
                  {label}
                </Chip>
              )
            })}
          </div>
          <Field label="Lembrete da teleconsulta" hint="A Sofia envia o link da sala esse tanto de minutos antes" style={{ marginTop: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Input type="number" min={5} max={60}
                value={config.lembrete_teleconsulta_min || 10}
                onChange={e => setConfig({ ...config, lembrete_teleconsulta_min: Number(e.target.value) })}
                style={{ width: 100 }} />
              <span style={{ fontSize: 13.5, color: 'var(--texto-2)' }}>minutos antes</span>
            </div>
          </Field>
        </Secao>

        <Secao aberta={secaoAtiva === 'horarios'} titulo="Horário de funcionamento" descricao="A Sofia só oferece consulta nesses horários.">
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {DIAS.map((d, i) => {
              const valor: string = config.horario_funcionamento?.[d.key] || ''
              const aberto = !!valor
              const m = valor.match(FAIXA)
              return (
                <div key={d.key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 0', borderBottom: '1px solid var(--linha)', flexWrap: 'wrap', minHeight: 34 }}>
                  <Switch
                    checked={aberto}
                    onChange={v => {
                      if (v) setHorario(d.key, horariosAnteriores.current[d.key] || '08:00-18:00')
                      else { horariosAnteriores.current[d.key] = valor; setHorario(d.key, null) }
                    }}
                  />
                  <span style={{ width: 80, fontSize: 13.5, fontWeight: 500, color: aberto ? undefined : 'var(--texto-3)' }}>{d.label}</span>
                  {!aberto ? (
                    <span style={{ fontSize: 13.5, color: 'var(--texto-3)' }}>Fechado</span>
                  ) : m ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Input aria-label={`${d.label}, abre às`} type="time" value={m[1].padStart(5, '0')}
                        onChange={e => setHorario(d.key, `${e.target.value}-${m[2]}`)}
                        style={{ width: 112, minHeight: 34, padding: '5px 10px', fontSize: 13.5 }} />
                      <span style={{ fontSize: 13, color: 'var(--texto-3)' }}>às</span>
                      <Input aria-label={`${d.label}, fecha às`} type="time" value={m[2].padStart(5, '0')}
                        onChange={e => setHorario(d.key, `${m[1]}-${e.target.value}`)}
                        style={{ width: 112, minHeight: 34, padding: '5px 10px', fontSize: 13.5 }} />
                    </div>
                  ) : (
                    <Input value={valor} placeholder="08:00-18:00"
                      onChange={e => setHorario(d.key, e.target.value)}
                      style={{ flex: 1, minWidth: 160, minHeight: 34, padding: '5px 10px', fontSize: 13.5 }} />
                  )}
                </div>
              )
            })}
          </div>
          <Field label="Duração padrão da consulta (min)" style={{ marginTop: 14 }}>
            <Input type="number" value={config.duracao_consulta_padrao}
              onChange={e => setConfig({ ...config, duracao_consulta_padrao: Number(e.target.value) })}
              style={{ width: 120 }} />
          </Field>
        </Secao>

        <Secao aberta={secaoAtiva === 'precos'} titulo="Valores de consulta" descricao="A Sofia informa esses valores quando o paciente pergunta.">
          <Field label="Consulta padrão (R$)">
            <Input type="number" value={config.preco_consulta || ''}
              onChange={e => setConfig({ ...config, preco_consulta: Number(e.target.value) || null })}
              placeholder="250" style={{ width: 180 }} />
          </Field>

          <Field label="Valores por tipo (opcional)" style={{ marginTop: 16 }}>
            {Object.keys(config.precos_tipos || {}).length > 0 && (
              <div className="cfg-lista">
                {Object.entries(config.precos_tipos || {}).map(([k, v]) => (
                  <div key={k} className="cfg-linha">
                    <span className="corpo nome">{k}</span>
                    <span style={{ color: 'var(--texto)', fontVariantNumeric: 'tabular-nums' }}>{Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                    <IconButton icon={X} size={32} onClick={() => removePreco(k)} aria-label={`Remover ${k}`} />
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Input value={novoPrecoLabel} onChange={e => setNovoPrecoLabel(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addPreco() } }}
                placeholder="Ex.: Retorno" style={{ flex: 1, minWidth: 140 }} />
              <Input type="number" value={novoPrecoValor} onChange={e => setNovoPrecoValor(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addPreco() } }}
                placeholder="Valor" style={{ width: 120 }} />
              <Button type="button" variant="secondary" onClick={addPreco} style={{ height: 38 }}>Adicionar</Button>
            </div>
          </Field>
        </Secao>

        <Secao aberta={secaoAtiva === 'saudacao'} titulo="Saudação personalizada" descricao="A primeira mensagem que a Sofia envia em cada conversa.">
          <Field label="Mensagem" hint="Deixe em branco para a Sofia usar a saudação padrão.">
            <Textarea
              value={config.saudacao || ''}
              onChange={e => setConfig({ ...config, saudacao: e.target.value })}
              rows={4}
              placeholder="Ex.: Olá! Sou a Sofia, assistente da Clínica São Luís. Como posso te ajudar hoje?"
            />
          </Field>
        </Secao>

        <Secao aberta={secaoAtiva === 'relatorio'} titulo="Relatório diário" descricao="A Sofia envia um resumo das consultas do dia no horário escolhido">
          <Linha>
            <Switch label="Relatório diário ativo" descricao="Enviado no horário e nos canais abaixo"
              checked={config.relatorio_diario_ativo !== false} onChange={v => setConfig({ ...config, relatorio_diario_ativo: v })} />
          </Linha>
          <div style={{ marginTop: 14, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <Field label="Horário de envio" hint="Envio aproximado (pode variar em até 30 minutos)">
              <Input type="time" value={config.relatorio_diario_horario || '07:00'}
                onChange={e => setConfig({ ...config, relatorio_diario_horario: e.target.value })} />
            </Field>
            <Field label="WhatsApp do médico">
              <Input type="tel" value={config.relatorio_whatsapp || ''}
                onChange={e => setConfig({ ...config, relatorio_whatsapp: e.target.value })}
                placeholder="+55 47 99999-9999" />
            </Field>
            <Field label="E-mail do médico" style={{ gridColumn: '1 / -1' }}>
              <Input type="email" value={config.relatorio_email || ''}
                onChange={e => setConfig({ ...config, relatorio_email: e.target.value })}
                placeholder="medico@clinica.com" />
            </Field>
          </div>

          <Field label="Canais de envio" style={{ marginTop: 14 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(['whatsapp', 'email'] as const).map(canal => {
                const canais: string[] = config.relatorio_diario_canais || ['whatsapp']
                const ativo = canais.includes(canal)
                return (
                  <Chip key={canal} ativo={ativo} icon={canal === 'whatsapp' ? MessageCircle : Mail}
                    onClick={() => {
                      const novos = ativo ? canais.filter(c => c !== canal) : [...canais, canal]
                      setConfig({ ...config, relatorio_diario_canais: novos })
                    }}>
                    {canal === 'whatsapp' ? 'WhatsApp' : 'E-mail'}
                  </Chip>
                )
              })}
            </div>
          </Field>

          <div style={{ marginTop: 16 }}>
            <Button type="button" variant="secondary" disabled={testando} onClick={enviarTeste}>{testando ? 'Enviando' : 'Enviar um relatório de teste'}</Button>
          </div>
        </Secao>
        <div className="cfg-acoes"><Button type="submit" disabled={salvando}>{salvando ? 'Salvando' : 'Salvar alterações'}</Button></div>
      </form>
    </Painel>
  )
}

/** Uma parte das configurações da Sofia; só a escolhida nas abas aparece. */
function Secao({ aberta, titulo, descricao, children }: { aberta: boolean; titulo: string; descricao?: string; children: React.ReactNode }) {
  if (!aberta) return null
  return (
    <div className="cfg-bloco" style={{ border: 0, padding: 0, margin: 0 }}>
      <div className="cfg-bloco-cab"><div><h3>{titulo}</h3>{descricao && <p>{descricao}</p>}</div></div>
      <div>{children}</div>
    </div>
  )
}

function Linha({ children }: { children: React.ReactNode }) {
  return <div style={{ padding: '10px 0', borderBottom: '1px solid var(--linha)' }}>{children}</div>
}
