'use client'
/**
 * Página pública em que o paciente marca a própria consulta (link da agenda online).
 * Escolha de dia e horário: clara. Confirmação: modo azul.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, CircleAlert, ClipboardList } from '@/components/icones'
import { tokens as T } from '@/lib/design-tokens'
import { CLINICA_DEMO, MEDICO_DEMO, ehDemo } from '@/lib/demo'
import { notificar } from '@/components/ui/dialogos'
import { Avatar, Button, EmptyState, Field, IconButton, Input, Modal, SegmentedControl, Textarea } from '@/components/ui'
import { CascaPublica, Spinner, cartaoPublico } from '@/components/publico/CascaPublica'
import { ColunaAzul, OpcaoAzul, TelaAzul, TituloAzul } from '@/components/azul'
import { dataLocal, gerarConvite, porPeriodo } from './convite'

type Props = { medicoSlug: string; clinicaSlug?: string }
type Medico = { id: string; nome: string; especialidade: string | null; crm: string | null; foto_url: string | null; agenda_publica_config?: any }
type Clinica = { id: string; nome: string; logo_url: string | null }
type Resultado = { status: 'confirmado' | 'aguardando_confirmacao'; urlFormulario: string | null; data: string; horario: string }

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const DIAS_INTEIROS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']

const porExtenso = (iso: string) => {
  const d = new Date(iso + 'T12:00:00')
  return `${DIAS_INTEIROS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()].toLowerCase()}`
}

function formatarTelefone(v: string) {
  const n = v.replace(/\D/g, '').slice(0, 11)
  if (n.length <= 2) return n
  if (n.length <= 6) return `(${n.slice(0, 2)}) ${n.slice(2)}`
  const corte = n.length <= 10 ? 6 : 7
  return `(${n.slice(0, 2)}) ${n.slice(2, corte)}-${n.slice(corte)}`
}

// Demonstração: agenda de exemplo, sem nenhuma chamada ao servidor
const CONFIG_DEMO = { duracao_consulta_min: 30, modo_aprovacao: 'manual' } // igual a Configurações, Agenda online
const HORAS_DEMO = ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30']
function slotsDemo(iso: string): string[] {
  const d = new Date(iso + 'T12:00:00')
  if ([0, 6].includes(d.getDay()) || iso <= dataLocal(new Date())) return []
  return HORAS_DEMO.filter((_, i) => (i + d.getDate()) % 3 !== 0)
}
function mesDemo(ano: number, mes: number): Record<string, number> {
  const out: Record<string, number> = {}
  for (let dia = 1; dia <= new Date(ano, mes, 0).getDate(); dia++) {
    const iso = dataLocal(new Date(ano, mes - 1, dia))
    const n = slotsDemo(iso).length
    if (n) out[iso] = n
  }
  return out
}

const CSS = `
.agp { max-width: 880px; margin: 0 auto; }
.agp-medico { display: flex; align-items: center; gap: 14px; padding: 20px; border-bottom: 1px solid ${T.border.muted}; }
.agp-corpo { display: grid; grid-template-columns: minmax(0,1fr); }
.agp-corpo > section { padding: 20px; min-width: 0; }
.agp-corpo > section + section { border-top: 1px solid ${T.border.muted}; scroll-margin-top: 12px; }
.agp h2 { margin: 0; font-size: 16px; font-weight: 600; letter-spacing: -.01em; color: var(--texto); }
.agp-dias { display: grid; grid-template-columns: repeat(7,minmax(0,1fr)); gap: 4px; }
.agp-dias > span { text-align: center; font-size: 12.5px; color: var(--texto-3); padding: 4px 0; }
.agp-dia, .agp-hora { font: inherit; font-variant-numeric: tabular-nums; border-radius: 10px; border: 1px solid ${T.border.default}; background: #fff; color: var(--texto); cursor: pointer; padding: 0; transition: background-color .15s, border-color .15s; }
.agp-dia { height: 44px; font-size: 14.5px; font-weight: 500; }
.agp-hora { height: 44px; font-size: 14.5px; }
.agp-dia:not(:disabled):hover, .agp-hora:hover { background: var(--azul-suave); border-color: var(--azul); }
.agp-dia:disabled { border-color: transparent; background: none; color: var(--texto-3); font-weight: 400; cursor: default; }
.agp-dia[aria-current="date"]:not([aria-pressed="true"]) { text-decoration: underline; text-underline-offset: 4px; }
.agp-dia[aria-pressed="true"], .agp-hora[aria-pressed="true"] { background: var(--azul); border-color: var(--azul); color: #fff; font-weight: 600; }
.agp-horas { display: grid; grid-template-columns: repeat(auto-fill,minmax(84px,1fr)); gap: 8px; }
@media (min-width: 768px) {
  .agp-corpo { grid-template-columns: minmax(0,1.15fr) minmax(0,1fr); }
  .agp-corpo > section { padding: 24px; }
  .agp-medico { padding: 20px 24px; }
  .agp-corpo > section + section { border-top: 0; border-left: 1px solid ${T.border.muted}; }
}
@media (prefers-reduced-motion: reduce) { .agp-dia, .agp-hora { transition: none; } }
`

export default function AgendaPublica({ medicoSlug, clinicaSlug }: Props) {
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [medico, setMedico] = useState<Medico | null>(null)
  const [clinica, setClinica] = useState<Clinica | null>(null)

  const [mes, setMes] = useState(() => { const d = new Date(); return { ano: d.getFullYear(), mes: d.getMonth() + 1 } })
  const [disponibilidade, setDisponibilidade] = useState<Record<string, number> | null>(null)
  const [falhaMes, setFalhaMes] = useState(false)
  const [data, setData] = useState<string | null>(null)
  const [slots, setSlots] = useState<string[] | null>(null)
  const [falhaSlots, setFalhaSlots] = useState(false)
  const [tentativa, setTentativa] = useState(0)

  const [horario, setHorario] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [dados, setDados] = useState<DadosPaciente>({ nome: '', telefone: '', email: '', motivo: '', primeiraConsulta: true })
  const refHorarios = useRef<HTMLElement>(null)

  const config = medico?.agenda_publica_config
  const duracao = Number(config?.duracao_consulta_min) || 30

  const carregarPerfil = useCallback(async () => {
    setLoading(true)
    setErro(null)
    if (ehDemo()) {
      if (medicoSlug === 'dr-marcos-vieira') setErro('Essa agenda online está fechada no momento. Fale com a clínica para marcar.')
      else {
        setMedico({ ...MEDICO_DEMO, agenda_publica_config: CONFIG_DEMO })
        setClinica(CLINICA_DEMO)
      }
      setLoading(false)
      return
    }
    try {
      // Pelo servidor: o paciente não tem acesso direto ao banco
      const q = new URLSearchParams({ medico: medicoSlug })
      if (clinicaSlug) q.set('clinica', clinicaSlug)
      const r = await fetch('/api/agenda-publica/perfil?' + q.toString())
      const j = await r.json().catch(() => ({}))
      if (r.ok && j.medico) {
        setMedico(j.medico)
        setClinica(j.clinica || null)
      } else if (r.status === 403) setErro('Essa agenda online está fechada no momento. Fale com a clínica para marcar.')
      else if (r.status === 404) setErro('Não encontramos essa agenda. Confira o link com a clínica.')
      else setErro('Não foi possível abrir a agenda agora. Tente de novo em alguns minutos.')
    } catch {
      setErro('Não foi possível abrir a agenda. Confira a internet e tente de novo.')
    } finally {
      setLoading(false)
    }
  }, [medicoSlug, clinicaSlug])

  useEffect(() => { carregarPerfil() }, [carregarPerfil])

  // Buscar de novo não tira a pessoa do dia que ela escolheu
  const manterDia = useRef<string | null>(null)
  const tentarDeNovo = () => { manterDia.current = data; setTentativa(t => t + 1) }

  // Dias com vaga no mês; já deixa escolhido o primeiro, para o paciente ver horários de cara
  useEffect(() => {
    if (!medico) return
    let vivo = true
    setDisponibilidade(null)
    setFalhaMes(false)
    setData(null)
    const receber = (d: Record<string, number>) => {
      if (!vivo) return
      const hoje = dataLocal(new Date())
      const escolhido = manterDia.current; manterDia.current = null
      setDisponibilidade(d)
      setData(escolhido && d[escolhido] > 0 ? escolhido : Object.keys(d).filter(k => k >= hoje && d[k] > 0).sort()[0] || null)
    }
    if (ehDemo()) { receber(mesDemo(mes.ano, mes.mes)); return }
    fetch(`/api/agenda-publica/slots?medico=${encodeURIComponent(medicoSlug)}&mes=${mes.ano}-${String(mes.mes).padStart(2, '0')}`)
      .then(async r => { const j = await r.json(); if (!r.ok || !j.disponibilidade) throw new Error(); receber(j.disponibilidade) })
      .catch(() => { if (vivo) setFalhaMes(true) })
    return () => { vivo = false }
  }, [medico, mes, medicoSlug, tentativa])

  useEffect(() => {
    setSlots(null)
    setFalhaSlots(false)
    if (!data || !medico) return
    if (ehDemo()) { setSlots(slotsDemo(data)); return }
    let vivo = true
    fetch(`/api/agenda-publica/slots?medico=${encodeURIComponent(medicoSlug)}&data=${data}`)
      .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(); if (vivo) setSlots(j.slots || []) })
      .catch(() => { if (vivo) setFalhaSlots(true) })
    return () => { vivo = false }
  }, [data, medico, medicoSlug])

  async function enviar(d: DadosPaciente) {
    if (!data || !horario || enviando) return
    if (ehDemo()) {
      setResultado({ status: config?.modo_aprovacao === 'manual' ? 'aguardando_confirmacao' : 'confirmado', urlFormulario: null, data, horario })
      return
    }
    setEnviando(true)
    try {
      const res = await fetch('/api/agenda-publica/solicitar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          medicoSlug,
          clinicaSlug: clinicaSlug || undefined,
          dataHora: new Date(`${data}T${horario}:00-03:00`).toISOString(),
          nome: d.nome.trim(),
          telefone: d.telefone.replace(/\D/g, ''),
          email: d.email.trim() || undefined,
          motivo: d.motivo.trim() || undefined,
          primeiraConsulta: d.primeiraConsulta,
        }),
      })
      const j = await res.json().catch(() => ({}))
      if (j.sucesso) {
        setResultado({ status: j.status, urlFormulario: j.urlFormulario || null, data, horario })
      } else if (res.status === 409) {
        notificar('Esse horário acabou de ser ocupado. Escolha outro.', 'erro')
        setHorario(null)
        tentarDeNovo()
      } else {
        notificar('Não foi possível marcar. Tente de novo ou fale com a clínica.', 'erro')
      }
    } catch {
      notificar('Não foi possível marcar. Confira a internet e tente de novo.', 'erro')
    } finally {
      setEnviando(false)
    }
  }

  if (loading) {
    return (
      <CascaPublica>
        <div role="status" aria-label="Abrindo a agenda" style={{ display: 'flex', justifyContent: 'center', padding: '64px 0' }}><Spinner tamanho={28} /></div>
      </CascaPublica>
    )
  }

  if (erro || !medico) {
    return (
      <CascaPublica>
        <div style={{ ...cartaoPublico, maxWidth: 440, margin: '0 auto', padding: '32px 24px', boxSizing: 'border-box' }}>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 600, letterSpacing: '-.02em', color: T.text.primary }}>Agenda indisponível</h1>
          <p style={{ margin: '8px 0 20px', fontSize: 15, lineHeight: 1.5, color: T.text.secondary }}>{erro}</p>
          <Button variant="secondary" size="lg" block onClick={carregarPerfil}>Tentar de novo</Button>
        </div>
      </CascaPublica>
    )
  }

  if (resultado) {
    return (
      <Confirmacao
        resultado={resultado} data={resultado.data} horario={resultado.horario} duracao={duracao} medico={medico} clinica={clinica}
        onOutra={() => { setResultado(null); setHorario(null); setTentativa(t => t + 1) }}
      />
    )
  }

  const agora = new Date()
  const hoje = dataLocal(agora)
  const primeiroMes = mes.ano < agora.getFullYear() || (mes.ano === agora.getFullYear() && mes.mes <= agora.getMonth() + 1)
  const mudarMes = (n: number) => { const d = new Date(mes.ano, mes.mes - 1 + n, 1); setMes({ ano: d.getFullYear(), mes: d.getMonth() + 1 }) }
  const vazio = disponibilidade && !Object.keys(disponibilidade).some(k => k >= hoje && disponibilidade[k] > 0)

  function escolherDia(iso: string) {
    setData(iso)
    if (window.innerWidth < 768) {
      const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      requestAnimationFrame(() => refHorarios.current?.scrollIntoView({ block: 'start', behavior: suave ? 'smooth' : 'auto' }))
    }
  }

  return (
    <CascaPublica clinica={clinica}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <main className="agp" style={cartaoPublico}>
        <div className="agp-medico">
          <Avatar nome={medico.nome} src={medico.foto_url} size={52} />
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 600, letterSpacing: '-.02em', lineHeight: 1.25, color: T.text.primary }}>{medico.nome}</h1>
            <div style={{ marginTop: 2, fontSize: 14, color: T.text.secondary }}>{[medico.especialidade, medico.crm ? `CRM ${medico.crm}` : null].filter(Boolean).join(', ')}</div>
            <div style={{ marginTop: 2, fontSize: 14, color: T.text.secondary }}>
              Consulta de {duracao} minutos{config?.modo_aprovacao === 'manual' ? '. A clínica confirma o horário depois do pedido.' : ''}
            </div>
          </div>
        </div>

        <div className="agp-corpo">
          <section aria-labelledby="agp-t-dia">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h2 id="agp-t-dia">Escolha o dia</h2>
                <div aria-live="polite" style={{ marginTop: 2, fontSize: 14, color: T.text.secondary }}>{MESES[mes.mes - 1]} de {mes.ano}</div>
              </div>
              <IconButton icon={ChevronLeft} variant="outline" size={40} aria-label="Mês anterior" disabled={primeiroMes} style={primeiroMes ? { opacity: 0.4, cursor: 'default' } : undefined} onClick={() => mudarMes(-1)} />
              <IconButton icon={ChevronRight} variant="outline" size={40} aria-label="Próximo mês" onClick={() => mudarMes(1)} />
            </div>
            <div className="agp-dias" aria-busy={!disponibilidade && !falhaMes}>
              {DIAS.map(d => <span key={d}>{d}</span>)}
              {Array.from({ length: new Date(mes.ano, mes.mes - 1, 1).getDay() }, (_, i) => <i key={'v' + i} />)}
              {Array.from({ length: new Date(mes.ano, mes.mes, 0).getDate() }, (_, i) => {
                const iso = dataLocal(new Date(mes.ano, mes.mes - 1, i + 1))
                const livre = iso >= hoje && (disponibilidade?.[iso] || 0) > 0
                return (
                  <button key={iso} type="button" className="agp-dia" disabled={!livre} aria-pressed={iso === data} aria-current={iso === hoje ? 'date' : undefined}
                    aria-label={`${porExtenso(iso)}${livre ? '' : ', sem horário livre'}`} onClick={() => escolherDia(iso)}>{i + 1}</button>
                )
              })}
            </div>
          </section>

          <section ref={refHorarios} aria-labelledby="agp-t-hora">
            <h2 id="agp-t-hora">Escolha o horário</h2>
            {data && <div aria-live="polite" style={{ marginTop: 2, fontSize: 14, color: T.text.secondary }}>{porExtenso(data)}</div>}
            <div style={{ marginTop: 16 }}>
              {falhaMes || falhaSlots ? (
                <EmptyState icon={CircleAlert} titulo="Os horários não carregaram" descricao="Confira a internet e tente de novo."
                  acao={<Button variant="secondary" onClick={tentarDeNovo}>Tentar de novo</Button>} />
              ) : vazio ? (
                <EmptyState icon={CalendarDays} titulo={`Nenhum horário livre em ${MESES[mes.mes - 1].toLowerCase()}`} descricao="Veja se há vaga no mês seguinte."
                  acao={<Button variant="secondary" onClick={() => mudarMes(1)}>Ver próximo mês</Button>} />
              ) : !slots ? (
                <div role="status" aria-label="Carregando horários" style={{ display: 'flex', justifyContent: 'center', padding: 32 }}><Spinner tamanho={22} /></div>
              ) : slots.length === 0 ? (
                <EmptyState icon={CalendarDays} titulo="Nenhum horário livre neste dia" descricao="Escolha outro dia no calendário." />
              ) : (
                <div style={{ display: 'grid', gap: 18 }}>
                  {porPeriodo(slots).map(p => (
                    <div key={p.nome} role="group" aria-label={p.nome}>
                      <div aria-hidden style={{ fontSize: 13, color: T.text.tertiary, marginBottom: 8 }}>{p.nome}</div>
                      <div className="agp-horas">
                        {p.horarios.map(h => <button key={h} type="button" className="agp-hora" aria-pressed={h === horario} onClick={() => setHorario(h)}>{h}</button>)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {horario && data && (
        <SeusDados quando={`${porExtenso(data)}, às ${horario}`} manual={config?.modo_aprovacao === 'manual'} enviando={enviando} d={dados} setD={setDados} onEnviar={enviar} onFechar={() => setHorario(null)} />
      )}
    </CascaPublica>
  )
}

type DadosPaciente = { nome: string; telefone: string; email: string; motivo: string; primeiraConsulta: boolean }

function SeusDados({ quando, manual, enviando, d, setD, onEnviar, onFechar }: {
  d: DadosPaciente; setD: React.Dispatch<React.SetStateAction<DadosPaciente>>
  quando: string; manual: boolean; enviando: boolean; onEnviar: (d: DadosPaciente) => void; onFechar: () => void
}) {
  const [tentou, setTentou] = useState(false)
  const mudar = (p: Partial<DadosPaciente>) => setD(v => ({ ...v, ...p }))
  const erroNome = d.nome.trim().length < 2 ? 'Escreva seu nome completo.' : null
  const erroTelefone = d.telefone.replace(/\D/g, '').length < 10 ? 'Escreva o número com DDD.' : null
  const aviso = (id: string, t: string | null) => tentou && t ? <span id={id} role="alert" style={{ fontSize: 13, color: T.status.danger }}>{t}</span> : null
  const alto = { height: 44, fontSize: 16 } // 16px evita o zoom automático do iPhone

  return (
    <Modal titulo="Seus dados" onClose={onFechar} largura={460}>
      <form noValidate onSubmit={e => { e.preventDefault(); setTentou(true); if (!erroNome && !erroTelefone) onEnviar(d) }} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <p style={{ margin: 0, fontSize: 15, fontWeight: 500, color: T.text.primary }}>{quando}</p>
        <Field label="Nome completo">
          <Input aria-label="Nome completo" autoComplete="name" value={d.nome} onChange={e => mudar({ nome: e.target.value })} aria-invalid={tentou && !!erroNome} aria-describedby="agp-e-nome" style={alto} />
          {aviso('agp-e-nome', erroNome)}
        </Field>
        <Field label="WhatsApp">
          <Input aria-label="WhatsApp" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(11) 90000-0000" value={d.telefone} onChange={e => mudar({ telefone: formatarTelefone(e.target.value) })} aria-invalid={tentou && !!erroTelefone} aria-describedby="agp-e-tel" style={alto} />
          {aviso('agp-e-tel', erroTelefone)}
        </Field>
        <Field label="E-mail (opcional)">
          <Input aria-label="E-mail (opcional)" type="email" autoComplete="email" value={d.email} onChange={e => mudar({ email: e.target.value })} style={alto} />
        </Field>
        <Field label="Motivo da consulta (opcional)">
          <Textarea aria-label="Motivo da consulta (opcional)" rows={2} placeholder="Ex.: retorno, dor nas costas" value={d.motivo} onChange={e => mudar({ motivo: e.target.value })} style={{ fontSize: 16 }} />
        </Field>
        <Field label="É a sua primeira consulta aqui?">
          <SegmentedControl stretch options={[{ value: 'sim', label: 'Sim' }, { value: 'nao', label: 'Já consultei antes' }]} value={d.primeiraConsulta ? 'sim' : 'nao'} onChange={v => mudar({ primeiraConsulta: v === 'sim' })} />
        </Field>
        <Button type="submit" size="lg" block disabled={enviando} style={{ height: 48 }}>
          {enviando ? (manual ? 'Enviando…' : 'Marcando…') : manual ? 'Pedir horário' : 'Marcar consulta'}
        </Button>
      </form>
    </Modal>
  )
}

function Confirmacao({ resultado, data, horario, duracao, medico, clinica, onOutra }: {
  resultado: Resultado; data: string; horario: string; duracao: number; medico: Medico; clinica: Clinica | null; onOutra: () => void
}) {
  const aguardando = resultado.status === 'aguardando_confirmacao'
  const com = `${medico.nome}${clinica ? `, ${clinica.nome}` : ''}`
  const raiz = useRef<HTMLDivElement>(null)
  useEffect(() => { window.scrollTo(0, 0); raiz.current?.focus() }, [])

  const convite = useMemo(() => () => {
    const ics = gerarConvite({
      inicio: new Date(`${data}T${horario}:00-03:00`), duracaoMin: duracao, titulo: `Consulta com ${medico.nome}`,
      descricao: [clinica?.nome, aguardando ? 'Horário ainda depende da confirmação da clínica.' : null].filter(Boolean).join('\n') || undefined,
    })
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'consulta.ics'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }, [data, horario, duracao, medico.nome, clinica?.nome, aguardando])

  return (
    <div ref={raiz} tabIndex={-1} style={{ outline: 'none' }}>
      <TelaAzul topo={clinica ? <span style={{ fontSize: 17, fontWeight: 500 }}>{clinica.nome}</span> : undefined}>
        <TituloAzul apoio={
          <>
            <div style={{ fontWeight: 500 }}>{porExtenso(data)}, às {horario}</div>
            <div>{com}</div>
            <div style={{ marginTop: 14 }}>{aguardando ? 'O horário fica reservado até a clínica confirmar. O contato é pelo WhatsApp que você informou.' : 'O horário já está na agenda da clínica.'}</div>
          </>
        }>{aguardando ? 'Pedido enviado' : 'Consulta marcada'}</TituloAzul>
        <ColunaAzul>
          {resultado.urlFormulario && (
            <OpcaoAzul principal icone={ClipboardList} titulo="Preencher formulário" apoio="Adianta a sua consulta" onClick={() => window.open(resultado.urlFormulario!, '_blank', 'noopener,noreferrer')} />
          )}
          <OpcaoAzul principal={!resultado.urlFormulario} icone={CalendarPlus} titulo="Guardar no calendário" apoio={`${horario}, ${duracao} minutos`} onClick={convite} />
          <OpcaoAzul icone={CalendarDays} titulo="Marcar outra consulta" onClick={onOutra} />
        </ColunaAzul>
      </TelaAzul>
    </div>
  )
}
