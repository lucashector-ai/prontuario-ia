'use client'
/**
 * Ficha rápida do paciente — gaveta que abre por cima de qualquer tela
 * (abrirFicha(pacienteId)). Tudo que a recepção e o médico precisam para decidir
 * na hora: contato, alertas, números, próximos horários, retornos e a linha do tempo
 * (consultas, agendamentos, faltas, chegadas e esperas). Exporta em PDF ou arquivo.
 */
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarPlus, Copy, Download, FileText, MessageCircle, Printer, TriangleAlert } from '@/components/icones'
import { Avatar, Badge, Button, Drawer, EmptyState, IconButton, Tabs } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { registrarAcesso } from '@/lib/auditoria'
import { carregarFicha360, ehDemo, EVENTO_FICHA, type Ficha360 } from '@/lib/atendimento/cliente'
import { formatarTelefone } from '@/lib/atendimento/comum'

type Evento = { quando: string; titulo: string; detalhe?: string | null; selo?: { texto: string; tom: 'success' | 'danger' | 'warning' | 'neutral' | 'accent' } }

const dataBR = (iso?: string | null, comHora = false) => iso
  ? new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', ...(comHora ? { hour: '2-digit', minute: '2-digit' } : {}) })
  : ''
const minutos = (a?: string | null, b?: string | null) => (a && b ? Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000)) : null)
const idade = (n?: string | null) => {
  if (!n) return null
  const d = new Date(n + 'T12:00:00'), h = new Date()
  let i = h.getFullYear() - d.getFullYear()
  if (h.getMonth() < d.getMonth() || (h.getMonth() === d.getMonth() && h.getDate() < d.getDate())) i--
  return i
}

/** Montada uma vez no AppShell; escuta abrirFicha(). */
export function FichaRapidaGlobal() {
  const [pacienteId, setPacienteId] = useState<string | null>(null)
  useEffect(() => {
    const abrir = (e: Event) => setPacienteId((e as CustomEvent<string>).detail)
    window.addEventListener(EVENTO_FICHA, abrir)
    return () => window.removeEventListener(EVENTO_FICHA, abrir)
  }, [])
  if (!pacienteId) return null
  return <FichaRapida key={pacienteId} pacienteId={pacienteId} onClose={() => setPacienteId(null)} />
}

export function FichaRapida({ pacienteId, onClose }: { pacienteId: string; onClose: () => void }) {
  const router = useRouter()
  const [f, setF] = useState<Ficha360 | null>(null)
  const [erro, setErro] = useState('')
  const [filtro, setFiltro] = useState<'tudo' | 'consultas' | 'agenda'>('tudo')

  useEffect(() => {
    carregarFicha360(pacienteId).then(d => { setF(d); registrarAcesso({ acao: 'visualizou', recurso: 'paciente', recursoId: pacienteId, pacienteId }) })
      .catch(e => setErro(e.message || 'Confira a conexão e tente de novo.'))
  }, [pacienteId])

  const eventos = useMemo<Evento[]>(() => {
    if (!f) return []
    const l: Evento[] = []
    if (filtro !== 'agenda') f.consultas.forEach(c => l.push({
      quando: c.data_hora || c.criado_em,
      titulo: c.diagnostico_principal || (Array.isArray(c.cids) && c.cids[0]?.descricao) || 'Consulta',
      detalhe: [c.medico, c.plano].filter(Boolean).join('. '),
    }))
    if (filtro !== 'consultas') {
      f.agendamentos.filter(a => ['faltou', 'cancelado'].includes(a.status) || new Date(a.data_hora).getTime() > Date.now()).forEach(a => l.push({
        quando: a.data_hora,
        titulo: /^(retorno|consulta)/i.test(a.motivo || '') ? a.motivo! : `${a.tipo === 'retorno' ? 'Retorno' : 'Consulta'}${a.motivo ? `, ${a.motivo}` : ''}`, detalhe: a.medico,
        selo: a.status === 'faltou' ? { texto: 'Faltou', tom: 'danger' } : a.status === 'cancelado' ? { texto: 'Cancelado', tom: 'neutral' } : { texto: 'Agendado', tom: 'accent' },
      }))
      f.atendimentos.forEach(t => {
        const espera = minutos(t.chegada_em, t.chamado_em), duracao = minutos(t.inicio_em, t.fim_em)
        l.push({
          quando: t.chegada_em, titulo: t.senha ? `Chegou à clínica, senha ${t.senha}` : 'Chegou à clínica',
          detalhe: [t.medico, espera !== null ? `esperou ${espera} min` : null, duracao !== null ? `consulta de ${duracao} min` : null].filter(Boolean).join(', '),
          selo: t.status === 'ausente' ? { texto: 'Não atendeu à chamada', tom: 'warning' } : undefined,
        })
      })
      f.retornos.forEach(r => l.push({
        quando: r.criado_em, titulo: `Retorno pedido para perto de ${dataBR(r.data_prevista)}`,
        detalhe: [r.medico, r.motivo].filter(Boolean).join(', '),
        selo: r.status === 'agendado' || r.status === 'concluido' ? { texto: r.status === 'concluido' ? 'Feito' : 'Agendado', tom: 'success' } : { texto: 'Pendente', tom: 'warning' },
      }))
    }
    return l.sort((a, b) => b.quando.localeCompare(a.quando))
  }, [f, filtro])

  const p = f?.paciente
  const anos = idade(p?.data_nascimento)
  const pendentes = f?.retornos.filter(r => r.status === 'pendente' || r.status === 'lembrado') || []
  const futuros = (f?.agendamentos || []).filter(a => new Date(a.data_hora).getTime() > Date.now() && !['cancelado', 'faltou'].includes(a.status)).reverse()

  const ir = (url: string) => { onClose(); router.push(url + (ehDemo() ? (url.includes('?') ? '&' : '?') + 'demo=1' : '')) }
  const copiar = async (t: string) => { try { await navigator.clipboard.writeText(t); notificar('Copiado') } catch { notificar('O navegador não deixou copiar.', 'erro') } }

  const exportarArquivo = () => {
    if (!f) return
    registrarAcesso({ acao: 'exportou', recurso: 'paciente', recursoId: pacienteId, pacienteId, detalhes: { formato: 'json' } })
    const blob = new Blob([JSON.stringify({ exportado_em: new Date().toISOString(), origem: 'Clinical 360', ...f }, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `ficha-${(p?.nome || 'paciente').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\W+/g, '-').toLowerCase()}.json`
    a.click(); URL.revokeObjectURL(a.href)
  }
  const imprimir = () => {
    if (!f || !p) return
    registrarAcesso({ acao: 'imprimiu', recurso: 'paciente', recursoId: pacienteId, pacienteId })
    const esc = (s: any) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
    const linha = (k: string, v: any) => v ? `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>` : ''
    const w = window.open('', '_blank')
    if (!w) { notificar('Libere pop-ups para imprimir', 'erro'); return }
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Ficha de ${esc(p.nome)}</title><style>
      body{font-family:system-ui,sans-serif;color:#1D1D1F;margin:32px;font-size:13px} h1{font-size:20px;margin:0 0 4px} h2{font-size:14px;margin:22px 0 8px;border-bottom:1px solid #ddd;padding-bottom:4px}
      table{border-collapse:collapse;width:100%} th{text-align:left;width:170px;color:#666;font-weight:600;padding:3px 0;vertical-align:top} td{padding:3px 0}
      .ev{padding:6px 0;border-bottom:1px solid #f0f0f0} .q{color:#666;font-size:12px} .alerta{color:#b42318;font-weight:700}
    </style></head><body>
      <h1>${esc(p.nome)}</h1><div class="q">Ficha emitida em ${new Date().toLocaleString('pt-BR')} pelo Clinical 360</div>
      <h2>Dados</h2><table>${linha('Nascimento', p.data_nascimento ? `${dataBR(p.data_nascimento)}${anos !== null ? ` (${anos} anos)` : ''}` : '')}${linha('CPF', p.cpf)}${linha('Celular', formatarTelefone(p.telefone))}${linha('Email', p.email)}${linha('Convênio', [p.convenio, p.nr_carteirinha].filter(Boolean).join(', '))}${linha('Endereço', [p.endereco, p.cidade].filter(Boolean).join(', '))}</table>
      <h2>Saúde</h2><table>${p.alergias ? `<tr><th>Alergias</th><td class="alerta">${esc(p.alergias)}</td></tr>` : ''}${linha('Doenças', p.comorbidades)}${linha('Remédios em uso', p.medicamentos_uso)}</table>
      <h2>Histórico</h2>${eventos.map(e => `<div class="ev"><b>${esc(e.titulo)}</b>${e.selo ? `, ${esc(e.selo.texto).toLowerCase()}` : ''}<div class="q">${dataBR(e.quando, true)}${e.detalhe ? `. ${esc(e.detalhe)}` : ''}</div></div>`).join('') || '<div class="q">Sem registros.</div>'}
    </body></html>`)
    w.document.close(); setTimeout(() => w.print(), 300)
  }

  return (
    <Drawer titulo="Ficha do paciente" onClose={onClose} largura={560}
      rodape={f && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button icon={CalendarPlus} onClick={() => ir(`/agenda?novo=1&paciente_id=${pacienteId}&tipo=${pendentes.length ? 'retorno' : 'consulta'}${pendentes[0] ? `&data=${pendentes[0].data_prevista}` : ''}`)}>Agendar</Button>
          <Button variant="secondary" icon={MessageCircle} onClick={() => ir(`/chat?paciente_id=${pacienteId}${p?.telefone ? `&telefone=${String(p.telefone).replace(/\D/g, '')}` : ''}`)}>Conversa</Button>
          <Button variant="secondary" icon={FileText} onClick={() => ir(`/pacientes/${pacienteId}`)}>Prontuário completo</Button>
          <span style={{ flex: 1 }} />
          <IconButton icon={Printer} variant="outline" onClick={imprimir} title="Imprimir ou salvar a ficha em PDF" aria-label="Imprimir ou salvar em PDF" />
          <IconButton icon={Download} variant="outline" onClick={exportarArquivo} title="Baixar todos os dados do paciente (portabilidade LGPD)" aria-label="Baixar dados do paciente" />
        </div>
      )}>
      {erro ? <EmptyState icon={FileText} titulo="A ficha não abriu" descricao={erro} />
        : !f || !p ? <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{[0, 1, 2, 3].map(i => <span key={i} className="c360-skel" style={{ height: i ? 18 : 56, borderRadius: 10 }} />)}</div>
        : (
          <div style={{ display: 'grid', gap: 20, gridTemplateColumns: 'minmax(0,1fr)' }}>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              <Avatar nome={p.nome} size={52} src={p.foto_url} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 18, fontWeight: 600, letterSpacing: '-.015em' }}>{p.nome}</div>
                <div style={{ fontSize: 13.5, color: 'var(--texto-2)', marginTop: 2 }}>{[anos !== null ? `${anos} anos` : null, p.sexo, p.convenio ? `${p.convenio}${p.nr_carteirinha ? ` ${p.nr_carteirinha}` : ''}` : 'Particular'].filter(Boolean).join(', ')}</div>
                <div style={{ display: 'flex', gap: '2px 14px', flexWrap: 'wrap', marginTop: 4 }}>
                  {p.telefone && <button type="button" aria-label="Copiar telefone" onClick={() => copiar(String(p.telefone))} style={COPIAR}>{formatarTelefone(p.telefone)}<Copy size={13} /></button>}
                  {p.cpf && <button type="button" aria-label="Copiar CPF" onClick={() => copiar(String(p.cpf))} style={COPIAR}>CPF {p.cpf}<Copy size={13} /></button>}
                </div>
              </div>
            </div>

            <dl style={{ margin: 0, display: 'grid', gap: 10, fontSize: 14, lineHeight: 1.5 }}>
              <Saude rotulo="Alergias" texto={p.alergias} vazio="Nenhuma registrada" alerta />
              <Saude rotulo="Doenças" texto={p.comorbidades} />
              <Saude rotulo="Remédios em uso" texto={p.medicamentos_uso} vazio="Nenhum registrado" />
            </dl>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', borderBlock: '1px solid var(--linha)', padding: '12px 0' }}>
              <Numero valor={f.resumo.consultas} rotulo="Consultas" />
              <Numero valor={f.resumo.faltas} rotulo="Faltas" />
              <Numero valor={f.resumo.comparecimento === null ? 'Sem dados' : `${f.resumo.comparecimento}%`} rotulo="Comparecimento" />
            </div>

            {(futuros.length > 0 || pendentes.length > 0) && (
              <section>
                <h3 style={H3}>Próximos</h3>
                {futuros.slice(0, 3).map(a => <div key={a.id} style={LINHA}><span style={{ flex: 1 }}>{a.tipo === 'retorno' ? 'Retorno' : 'Consulta'}{a.medico ? ` com ${a.medico}` : ''}<span style={SUB}>{dataBR(a.data_hora, true)}</span></span><Badge tone="info" dot>Agendado</Badge></div>)}
                {pendentes.map(r => <div key={r.id} style={LINHA}><span style={{ flex: 1 }}>Retorno{r.motivo ? `, ${r.motivo}` : ''}<span style={SUB}>Perto de {dataBR(r.data_prevista)}</span></span><Badge tone="warning" dot>Falta agendar</Badge></div>)}
              </section>
            )}

            <section>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                <h3 style={{ ...H3, margin: 0 }}>Histórico</h3>
                <Tabs style={{ marginBottom: 0 }} ativa={filtro} onChange={k => setFiltro(k as typeof filtro)} tabs={[{ id: 'tudo', label: 'Tudo' }, { id: 'consultas', label: 'Consultas' }, { id: 'agenda', label: 'Agenda' }]} />
              </div>
              {!eventos.length ? <p style={{ margin: '8px 0 0', fontSize: 14, color: 'var(--texto-2)' }}>Nada registrado ainda.</p>
                : eventos.map((e, i) => <div key={i} style={LINHA}><span style={{ flex: 1, minWidth: 0 }}>{e.titulo}{e.detalhe && <span style={SUB}>{e.detalhe}</span>}<span style={SUB}>{dataBR(e.quando, true)}</span></span>{e.selo && <Badge tone={e.selo.tom} dot>{e.selo.texto}</Badge>}</div>)}
            </section>
          </div>
        )}
    </Drawer>
  )
}

const H3: React.CSSProperties = { margin: '0 0 4px', fontSize: 15, fontWeight: 600, letterSpacing: '-.01em' }
const LINHA: React.CSSProperties = { display: 'flex', alignItems: 'flex-start', gap: 12, padding: '10px 0', borderTop: '1px solid var(--linha)', fontSize: 14, fontWeight: 500 }
const SUB: React.CSSProperties = { display: 'block', marginTop: 2, fontSize: 13, fontWeight: 400, lineHeight: 1.45, color: 'var(--texto-2)' }
const COPIAR: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 28, border: 0, background: 'none', padding: 0, cursor: 'pointer', color: 'var(--azul-texto)', font: 'inherit', fontSize: 13.5 }

/** Alergia sempre aparece, com ícone e texto (nunca só cor). */
function Saude({ rotulo, texto, vazio, alerta }: { rotulo: string; texto?: string | null; vazio?: string; alerta?: boolean }) {
  if (!texto && !vazio) return null
  const forte = alerta && !!texto
  return (
    <div>
      <dt style={{ fontSize: 13, color: forte ? 'var(--erro)' : 'var(--texto-2)', display: 'flex', alignItems: 'center', gap: 6 }}>{forte && <TriangleAlert size={15} aria-hidden />}{rotulo}</dt>
      <dd style={{ margin: '2px 0 0', whiteSpace: 'pre-line', fontWeight: forte ? 600 : 400, color: texto ? (forte ? 'var(--erro)' : 'var(--texto)') : 'var(--texto-2)' }}>{texto || vazio}</dd>
    </div>
  )
}

function Numero({ valor, rotulo }: { valor: React.ReactNode; rotulo: string }) {
  return <div><div style={{ fontSize: 13, color: 'var(--texto-2)' }}>{rotulo}</div><div style={{ marginTop: 2, fontSize: 18, fontWeight: 600, letterSpacing: '-.02em', fontVariantNumeric: 'tabular-nums' }}>{valor}</div></div>
}
