'use client'

import { useMemo, useState } from 'react'
import { Check, CircleAlert, Copy, ExternalLink } from '@/components/icones'
import { tokens as T } from '@/lib/design-tokens'
import { AcoesDoCabecalho, Avatar, Badge, Button, Chip, Field, IconButton, Select, Switch } from '@/components/ui'
import { Bloco, PaginaConfig, Painel } from '@/components/configuracoes/base'
import { comDemo } from '@/lib/demo'
import type { AgendaConfig } from '@/lib/agenda-publica/slots'

export const ENDERECO_AGENDA = (process.env.NEXT_PUBLIC_APP_URL || 'https://clinical360.vercel.app').replace(/\/+$/, '') + '/agenda/'

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

type Opcao = { valor: number; label: string }
const DURACOES: Opcao[] = [15, 20, 30, 45, 60, 90].map(v => ({ valor: v, label: `${v} minutos` }))
const ANTECEDENCIAS_MIN: Opcao[] = [
  { valor: 1, label: '1 hora antes' }, { valor: 6, label: '6 horas antes' }, { valor: 12, label: '12 horas antes' },
  { valor: 24, label: '1 dia antes' }, { valor: 48, label: '2 dias antes' }, { valor: 72, label: '3 dias antes' },
]
const ANTECEDENCIAS_MAX: Opcao[] = [
  { valor: 7, label: '7 dias à frente' }, { valor: 15, label: '15 dias à frente' }, { valor: 30, label: '30 dias à frente' },
  { valor: 60, label: '60 dias à frente' }, { valor: 90, label: '90 dias à frente' }, { valor: 180, label: '6 meses à frente' },
]
const HORAS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`)

const CSS = `
.agon-grade { display: grid; grid-template-columns: minmax(0,1fr) 312px; gap: 16px; align-items: start; }
.agon-previa { position: sticky; top: 20px; min-width: 0; background: #fff; border: 1px solid ${T.border.default}; border-radius: 16px; padding: 20px; box-sizing: border-box; }
.agon-endereco { display: flex; align-items: center; height: 40px; border: 1px solid ${T.border.default}; border-radius: 10px; background: #fff; overflow: hidden; min-width: 0; }
.agon-endereco:focus-within { border-color: var(--azul); box-shadow: 0 0 0 3px var(--azul-suave); }
.agon-endereco[data-erro] { border-color: ${T.status.danger}; }
.agon-endereco > span:first-child { padding-left: 12px; font-size: 13.5px; color: var(--texto-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 0 1 auto; min-width: 0; }
.agon-endereco input { flex: 1 1 130px; min-width: 110px; height: 100%; border: 0; outline: none; background: transparent; font: inherit; font-size: 13.5px; font-weight: 500; color: var(--texto); padding: 0 10px 0 1px; }
.agon-endereco input:focus { box-shadow: none !important; outline: none !important; }
.agon-pedido { display: flex; align-items: center; gap: 10px 14px; flex-wrap: wrap; padding: 12px 0; border-bottom: 1px solid var(--linha); }
.agon-pedido:last-child { border-bottom: 0; padding-bottom: 0; }
.agon-escolha { border: 1px solid ${T.border.default}; border-radius: 10px; background: #fff; font: inherit; color: var(--texto); cursor: pointer; text-align: center; font-variant-numeric: tabular-nums; padding: 0; }
.agon-escolha:hover { background: var(--apagado); }
.agon-escolha[aria-pressed="true"] { border-color: var(--azul); background: var(--azul-suave); color: var(--azul-texto); font-weight: 600; }
@media (max-width: 1239px) { .agon-grade { grid-template-columns: minmax(0,1fr); } .agon-previa { position: static; } }
@media (max-width: 760px) {
  .agon-endereco { flex-basis: 100% !important; }
  .agon-pedido-acoes { width: 100%; }
  .agon-pedido-acoes > button { flex: 1; height: 40px !important; }
  .agon-dias > button { height: 40px !important; flex: 1 0 60px; justify-content: center; }
}
`

function quando(iso: string): string {
  const d = new Date(iso)
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return `${DIAS[d.getDay()]}, ${d.getDate()} ${MESES[d.getMonth()]}, ${hora}`
}

export default function Conteudo(props: any) {
  const {
    medico, medicosDisponiveis = [], trocarMedicoAtivo,
    ativa, setAtiva, slug, setSlug, config, setConfig,
    usarAlmoco, setUsarAlmoco, salvar, salvando,
    statusSlug, validandoSlug, erroSlug, sugestaoSlug, aplicarSugestao,
    copiado, copiarLink, toggleDiaSemana,
    solicitacoes, loadingSolicitacoes, confirmarSolicitacao, rejeitarSolicitacao, templates = [],
  } = props

  const slugSalvo: string | undefined = medico?.slug_publico
  const manual = config.modo_aprovacao === 'manual'
  const almoco: [string, string] = config.intervalo_almoco || ['12:00', '13:00']

  return (
    <PaginaConfig>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <AcoesDoCabecalho>
        <Button onClick={salvar} disabled={salvando || validandoSlug || statusSlug === 'erro'}>{salvando ? 'Salvando…' : 'Salvar'}</Button>
      </AcoesDoCabecalho>

      <div className="agon-grade">
        <Painel
          titulo="Marcação pelo paciente"
          descricao="O paciente abre o link, escolhe um horário livre e a consulta entra na Agenda."
          acao={medicosDisponiveis.length > 1 && (
            <Select aria-label="Profissional" value={medico.id} onChange={e => trocarMedicoAtivo(e.target.value)} style={{ width: 'auto', maxWidth: '100%', minWidth: 200, height: 40 }}>
              {medicosDisponiveis.map((m: any) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </Select>
          )}
        >
          {(manual || solicitacoes.length > 0) && (
            <Bloco titulo="Pedidos para confirmar" descricao={solicitacoes.length ? 'Cada pedido segura o horário até você responder.' : undefined}>
              {loadingSolicitacoes ? (
                <div className="c360-skel" style={{ height: 64, borderRadius: 10 }} />
              ) : solicitacoes.length === 0 ? (
                <p className="cfg-apoio">Nenhum pedido agora. Quando um paciente pedir um horário, ele aparece aqui e na Agenda.</p>
              ) : (
                <div>
                  {solicitacoes.map((s: any) => (
                    <div key={s.id} className="agon-pedido">
                      <Avatar nome={s.nome_paciente} size={36} />
                      <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 500, color: T.text.primary }}>{s.nome_paciente}</div>
                        <div style={{ fontSize: 13, color: T.text.secondary }}>{quando(s.data_hora)}{s.motivo ? `, ${s.motivo}` : ''}</div>
                        <div style={{ fontSize: 12.5, color: T.text.tertiary, overflowWrap: 'anywhere' }}>{[s.telefone, s.email, s.primeira_consulta ? 'primeira consulta' : null].filter(Boolean).join(', ')}</div>
                      </div>
                      <div className="agon-pedido-acoes" style={{ display: 'flex', gap: 8 }}>
                        <Button size="sm" variant="ghost" onClick={() => rejeitarSolicitacao(s)} aria-label={`Recusar pedido de ${s.nome_paciente}`}>Recusar</Button>
                        <Button size="sm" variant="secondary" onClick={() => confirmarSolicitacao(s)} aria-label={`Confirmar pedido de ${s.nome_paciente}`}>Confirmar</Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Bloco>
          )}

          <Bloco titulo="Página e link">
            <Switch
              checked={ativa}
              onChange={() => setAtiva(!ativa)}
              label="Receber marcações pelo link"
              descricao={ativa ? 'A página está aberta para os pacientes.' : 'A página está fechada. Ninguém consegue marcar pelo link.'}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
              <label htmlFor="agon-slug" style={{ fontSize: 13, fontWeight: 500, color: T.text.primary }}>Endereço da página</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <div className="agon-endereco" data-erro={statusSlug === 'erro' || undefined} style={{ flex: '1 1 260px' }}>
                  <span>{ENDERECO_AGENDA.replace(/^https?:\/\//, '')}</span>
                  <input
                    id="agon-slug" value={slug} placeholder="seu-nome" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                    onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                    aria-invalid={statusSlug === 'erro' || undefined} aria-describedby="agon-slug-aviso"
                  />
                </div>
                <IconButton icon={copiado ? Check : Copy} variant="outline" size={40} onClick={copiarLink} disabled={!slugSalvo || slug !== slugSalvo}
                  aria-label={copiado ? 'Link copiado' : 'Copiar link'} title={slugSalvo && slug === slugSalvo ? 'Copiar link' : 'Salve para copiar o link novo'} />
                <Button variant="secondary" icon={ExternalLink} disabled={!slugSalvo} title={slugSalvo ? undefined : 'Salve para abrir a página'}
                  onClick={() => slugSalvo && window.open(comDemo('/agenda/' + slugSalvo), '_blank')} style={{ height: 40 }}>Abrir página</Button>
              </div>
              <div id="agon-slug-aviso" aria-live="polite" style={{ fontSize: 12.5, color: erroSlug ? T.status.danger : T.text.tertiary, display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', minHeight: 18 }}>
                {erroSlug ? (
                  <>
                    <CircleAlert size={14} aria-hidden />{erroSlug}
                    {sugestaoSlug && <button type="button" className="cfg-link" onClick={aplicarSugestao}>Usar {sugestaoSlug}</button>}
                  </>
                ) : validandoSlug ? 'Conferindo se o endereço está livre…'
                  : copiado ? 'Link copiado.'
                  : statusSlug === 'ok' ? 'Endereço livre. O link antigo para de funcionar quando você salvar.'
                  : 'Letras minúsculas, números e hífen. Pelo menos 3 caracteres.'}
              </div>
            </div>
          </Bloco>

          <Bloco titulo="Regras">
            <div className="cfg-tres">
              <Escolha label="Duração da consulta" lista={DURACOES} valor={config.duracao_consulta_min} sufixo="minutos" onChange={v => setConfig({ ...config, duracao_consulta_min: v })} />
              <Escolha label="Marcar no mínimo" lista={ANTECEDENCIAS_MIN} valor={config.antecedencia_minima_horas} sufixo="horas antes" onChange={v => setConfig({ ...config, antecedencia_minima_horas: v })} />
              <Escolha label="Agenda aberta até" lista={ANTECEDENCIAS_MAX} valor={config.antecedencia_maxima_dias} sufixo="dias à frente" onChange={v => setConfig({ ...config, antecedencia_maxima_dias: v })} />
            </div>
            <Switch
              checked={!manual}
              onChange={v => setConfig({ ...config, modo_aprovacao: v ? 'automatico' : 'manual' })}
              label="Confirmar sozinho"
              descricao={manual ? 'Cada pedido espera a sua confirmação.' : 'O paciente escolhe o horário e a consulta já entra confirmada.'}
            />
          </Bloco>

          <Bloco titulo="Dias e horários">
            <div role="group" aria-label="Dias de atendimento" className="agon-dias" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {DIAS.map((d, i) => (
                <Chip key={d} ativo={config.dias_semana.includes(i)} onClick={() => toggleDiaSemana(i)}>{d}</Chip>
              ))}
            </div>
            <Intervalo label="Atendimento" inicio={config.horario_inicio} fim={config.horario_fim}
              onInicio={v => setConfig({ ...config, horario_inicio: v })} onFim={v => setConfig({ ...config, horario_fim: v })} />
            <Switch checked={usarAlmoco} onChange={() => setUsarAlmoco(!usarAlmoco)} label="Pausa para o almoço"
              descricao={usarAlmoco ? 'Nenhum horário é oferecido nesse intervalo.' : 'O dia fica aberto sem pausa.'} />
            {usarAlmoco && (
              <Intervalo label="Almoço" inicio={almoco[0]} fim={almoco[1]}
                onInicio={v => setConfig({ ...config, intervalo_almoco: [v, almoco[1]] })} onFim={v => setConfig({ ...config, intervalo_almoco: [almoco[0], v] })} />
            )}
          </Bloco>

          <Bloco titulo="Formulário antes da consulta" descricao="O paciente recebe o formulário depois de marcar. A IA resume as respostas para você ler antes da consulta.">
            {templates.length === 0 ? (
              <p className="cfg-apoio">Nenhum formulário criado. Crie o primeiro em Formulários, no menu.</p>
            ) : (
              <Field label="Formulário enviado">
                <Select aria-label="Formulário enviado" value={config.formulario_template_id || ''} onChange={e => setConfig({ ...config, formulario_template_id: e.target.value || null })}>
                  <option value="">Não enviar</option>
                  {templates.map((t: any) => <option key={t.id} value={t.id}>{t.nome}</option>)}
                </Select>
              </Field>
            )}
          </Bloco>
        </Painel>

        <Previa medico={medico} config={config} ativa={ativa} usarAlmoco={usarAlmoco} />
      </div>
    </PaginaConfig>
  )
}

function Escolha({ label, lista, valor, sufixo, onChange }: { label: string; lista: Opcao[]; valor: number; sufixo: string; onChange: (v: number) => void }) {
  // Valor antigo fora da lista continua aparecendo como está salvo
  const opcoes = lista.some(o => o.valor === valor) ? lista : [{ valor, label: `${valor} ${sufixo}` }, ...lista]
  return (
    <Field label={label}>
      <Select aria-label={label} value={String(valor)} onChange={e => onChange(Number(e.target.value))}>
        {opcoes.map(o => <option key={o.valor} value={o.valor}>{o.label}</option>)}
      </Select>
    </Field>
  )
}

function Intervalo({ label, inicio, fim, onInicio, onFim }: { label: string; inicio: string; fim: string; onInicio: (v: string) => void; onFim: (v: string) => void }) {
  const hora = (rotulo: string, valor: string, mudar: (v: string) => void) => (
    <Select aria-label={rotulo} value={valor} onChange={e => mudar(e.target.value)} style={{ width: 110, fontVariantNumeric: 'tabular-nums' }}>
      {(HORAS.includes(valor) ? HORAS : [valor, ...HORAS]).map(h => <option key={h} value={h}>{h}</option>)}
    </Select>
  )
  return (
    <Field label={label}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 13, color: T.text.secondary }}>
        {hora(`${label}: início`, inicio, onInicio)} até {hora(`${label}: fim`, fim, onFim)}
      </div>
    </Field>
  )
}

// Prévia montada só com as regras da tela, sem consultar horários ocupados

const paraMin = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m }
const paraHhmm = (min: number) => String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0')

/** Horários teóricos do dia (mesma regra de lib/agenda-publica/slots, sem consultar ocupação). */
function slotsTeoricos(config: AgendaConfig, usarAlmoco: boolean): string[] {
  const ini = paraMin(config.horario_inicio), fim = paraMin(config.horario_fim), dur = config.duracao_consulta_min
  const almoco = usarAlmoco && config.intervalo_almoco ? config.intervalo_almoco.map(paraMin) : null
  const out: string[] = []
  if (!dur || dur <= 0) return out
  for (let t = ini; t + dur <= fim; t += dur) {
    if (almoco && t < almoco[1] && t + dur > almoco[0]) continue
    out.push(paraHhmm(t))
  }
  return out
}

function Previa({ medico, config, ativa, usarAlmoco }: { medico: any; config: AgendaConfig; ativa: boolean; usarAlmoco: boolean }) {
  const [diaSel, setDiaSel] = useState(0)
  const [hora, setHora] = useState<string | null>(null)
  const slots = useMemo(() => slotsTeoricos(config, usarAlmoco), [config, usarAlmoco])

  // Próximos 5 dias de atendimento dentro da antecedência mínima e máxima
  const dias = useMemo(() => {
    const agora = new Date()
    const limiteMin = new Date(agora.getTime() + config.antecedencia_minima_horas * 3600 * 1000)
    const limiteMax = new Date(agora.getTime() + config.antecedencia_maxima_dias * 86400 * 1000)
    const out: { data: Date; slots: string[] }[] = []
    for (let i = 0; i < 60 && out.length < 5; i++) {
      const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + i)
      if (d > limiteMax) break
      if (!config.dias_semana.includes(d.getDay())) continue
      const livres = slots.filter(h => {
        const [hh, mm] = h.split(':').map(Number)
        return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm) >= limiteMin
      })
      if (livres.length) out.push({ data: d, slots: livres })
    }
    return out
  }, [config, slots])

  const dia = dias[Math.min(diaSel, Math.max(0, dias.length - 1))]
  const escolhida = dia && hora && dia.slots.includes(hora) ? hora : null

  return (
    <aside className="agon-previa" aria-label="Prévia da página do paciente">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, letterSpacing: '-.01em', color: T.text.primary }}>O que o paciente vê</h2>
        <Badge dot tone={ativa ? 'success' : 'neutral'}>{ativa ? 'Aberta' : 'Fechada'}</Badge>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingBottom: 16, borderBottom: `1px solid ${T.border.muted}` }}>
        <Avatar nome={medico?.nome} size={40} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 500, color: T.text.primary }}>{medico?.nome || 'Seu nome'}</div>
          <div style={{ fontSize: 12.5, color: T.text.tertiary }}>{[medico?.especialidade, `consulta de ${config.duracao_consulta_min} min`].filter(Boolean).join(', ')}</div>
        </div>
      </div>
      {!dia ? (
        <p style={{ margin: '16px 0 0', fontSize: 13, lineHeight: 1.5, color: T.text.secondary }}>Nenhum horário aparece com essas regras. Confira os dias, o horário de atendimento e a antecedência.</p>
      ) : (
        <>
          <div role="group" aria-label="Dia" style={{ display: 'grid', gridTemplateColumns: 'repeat(5,minmax(0,1fr))', gap: 6, marginTop: 16 }}>
            {dias.map((d, i) => (
              <button key={d.data.toISOString()} type="button" className="agon-escolha" aria-pressed={dia === d} onClick={() => { setDiaSel(i); setHora(null) }} style={{ height: 52 }}>
                <span style={{ display: 'block', fontSize: 12 }}>{DIAS[d.data.getDay()]}</span>
                <span style={{ display: 'block', fontSize: 15, fontWeight: 600 }}>{d.data.getDate()}</span>
              </button>
            ))}
          </div>
          <div role="group" aria-label="Horário" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 6, marginTop: 12 }}>
            {dia.slots.slice(0, 12).map(h => (
              <button key={h} type="button" className="agon-escolha" aria-pressed={escolhida === h} onClick={() => setHora(h)} style={{ height: 36, fontSize: 13 }}>{h}</button>
            ))}
          </div>
          {dia.slots.length > 12 && <p style={{ margin: '8px 0 0', fontSize: 12.5, color: T.text.tertiary }}>e mais {dia.slots.length - 12} {dia.slots.length === 13 ? 'horário' : 'horários'}</p>}
        </>
      )}
      <p aria-live="polite" style={{ margin: '16px 0 0', paddingTop: 14, borderTop: `1px solid ${T.border.muted}`, fontSize: 12.5, lineHeight: 1.5, color: T.text.tertiary }}>
        {escolhida
          ? config.modo_aprovacao === 'manual' ? `O pedido das ${escolhida} esperaria a sua confirmação.` : `A consulta das ${escolhida} entraria confirmada na Agenda.`
          : 'Prévia com as regras desta tela. Horários já ocupados não são descontados aqui.'}
      </p>
    </aside>
  )
}
