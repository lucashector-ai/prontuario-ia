'use client'
/**
 * Orçamentos: a recepção monta a partir dos procedimentos, envia pelo WhatsApp com o link do portal
 * do paciente e acompanha até aprovar e agendar. O paciente responde pelo portal.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Copy, FileText, Pencil, Plus, Send, Trash2, X } from '@/components/icones'
import { EscolherPaciente } from '@/components/pacientes/EscolherPaciente'
import { Esqueleto, EstiloGestao, ItemSuspenso, MenuLinha, Numeros } from '@/components/pacientes/base'
import { usePageHeader } from '@/components/shell/header-context'
import { AcoesDoCabecalho, Badge, Button, Card, Chip, Drawer, EmptyState, Field, IconButton, Input, Tabs, Textarea, type BadgeTone } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { ehDemo, avisoDemo, comDemo } from '@/lib/demo'
import { copiarTexto } from '@/lib/copiar'
import { pacienteDemo, PACIENTES_DEMO } from '@/lib/demo-dados'
import { CONDICOES_PADRAO, hojeSP, totalDe, type ItemOrcamento, type StatusOrcamento } from '@/lib/orcamentos/calculos'

type Orc = {
  id: string; numero: number; status: string; status_visivel: StatusOrcamento; validade: string; total: number; desconto: number
  condicoes: string[]; condicao_escolhida: string | null; observacoes: string | null; agendado: boolean; criado_em: string; respondido_em: string | null
  motivo_recusa: string | null; paciente_id: string; medico_id: string | null; paciente: { nome: string; telefone: string | null } | null
  itens: (ItemOrcamento & { id?: string })[]
}
type Filtro = 'todos' | 'enviar' | 'aguardando' | 'agendar' | 'encerrados'

const brl = (n: number) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const num = (n: number) => 'nº ' + String(n).padStart(4, '0')
const dataBR = (iso: string) => new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })

const STATUS: Record<StatusOrcamento, [string, BadgeTone]> = {
  rascunho: ['Rascunho', 'neutral'], enviado: ['Enviado', 'info'], visto: ['Paciente viu', 'info'], aprovado: ['Aprovado', 'success'],
  recusado: ['Recusado', 'danger'], cancelado: ['Cancelado', 'neutral'], expirado: ['Vencido', 'warning'],
}
const NOVO: Partial<Orc> = { itens: [], condicoes: CONDICOES_PADRAO }

function demoOrcamentos(): Orc[] {
  const d = (dias: number) => new Date(Date.now() + dias * 864e5).toLocaleDateString('en-CA')
  const base = (o: Partial<Orc>): Orc => ({ id: 'demo-' + o.numero, numero: 1, status: 'rascunho', status_visivel: 'rascunho', validade: d(15), total: 0, desconto: 0, condicoes: CONDICOES_PADRAO, condicao_escolhida: null, observacoes: null, agendado: false, criado_em: new Date().toISOString(), respondido_em: null, motivo_recusa: null, paciente_id: 'demo-pac-1', medico_id: null, itens: [], ...o, paciente: pacienteDemo(o.paciente_id || 'demo-pac-1') } as Orc)
  return [
    base({ numero: 6, status: 'aprovado', status_visivel: 'aprovado', total: 1180, paciente_id: 'demo-pac-0', condicao_escolhida: 'Cartão de crédito em até 3x', respondido_em: new Date().toISOString(), itens: [{ descricao: 'Toxina botulínica (3 regiões)', quantidade: 1, valor_unitario: 980 }, { descricao: 'Retorno de avaliação', quantidade: 1, valor_unitario: 200 }] }),
    base({ numero: 5, status: 'visto', status_visivel: 'visto', total: 450, validade: d(3), paciente_id: 'demo-pac-6', itens: [{ descricao: 'Ultrassom de abdome total', quantidade: 1, valor_unitario: 450 }] }),
    base({ numero: 4, status: 'enviado', status_visivel: 'enviado', total: 720, paciente_id: 'demo-pac-7', itens: [{ descricao: 'Infiltração articular', quantidade: 2, valor_unitario: 360 }] }),
    base({ numero: 3, status: 'rascunho', status_visivel: 'rascunho', total: 300, paciente_id: 'demo-pac-2', itens: [{ descricao: 'Eletrocardiograma com laudo', quantidade: 1, valor_unitario: 300 }] }),
    base({ numero: 2, status: 'recusado', status_visivel: 'recusado', total: 2400, motivo_recusa: 'Vou fazer pelo convênio', paciente_id: 'demo-pac-8', itens: [{ descricao: 'Pacote fisioterapia (10 sessões)', quantidade: 1, valor_unitario: 2400 }] }),
  ]
}

export default function OrcamentosPage() {
  usePageHeader('Orçamentos', 'Propostas para pacientes particulares')
  const router = useRouter()
  const [lista, setLista] = useState<Orc[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)
  const carregou = useRef(false)
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [editor, setEditor] = useState<Partial<Orc> | null>(null)
  const demo = typeof window !== 'undefined' && ehDemo()

  const carregar = useCallback(async () => {
    if (ehDemo()) { setLista(demoOrcamentos()); setCarregando(false); return }
    try {
      const r = await fetch('/api/orcamentos')
      const j = await r.json()
      if (!r.ok) throw new Error(j.error)
      setLista(j.orcamentos || []); setErro(false); carregou.current = true
    } catch { if (carregou.current) notificar('A lista não atualizou. Recarregue a página.', 'erro'); else setErro(true) } finally { setCarregando(false) }
  }, [])
  useEffect(() => { carregar() }, [carregar])

  // ?novo=1&paciente_id=… (da ficha do paciente) abre o editor já com o paciente
  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    if (p.get('novo') === '1') setEditor({ paciente_id: p.get('paciente_id') || '', itens: [], condicoes: CONDICOES_PADRAO })
  }, [])
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('id')
    if (id && lista.length) setTimeout(() => document.getElementById('orc-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 200)
  }, [lista.length])

  const mes = hojeSP().slice(0, 7)
  const k = useMemo(() => ({
    enviar: lista.filter(o => o.status_visivel === 'rascunho'),
    aguardando: lista.filter(o => ['enviado', 'visto'].includes(o.status_visivel)),
    agendar: lista.filter(o => o.status_visivel === 'aprovado' && !o.agendado),
    aprovadoMes: lista.filter(o => o.status_visivel === 'aprovado' && (o.respondido_em || '').slice(0, 7) === mes).reduce((s, o) => s + Number(o.total), 0),
  }), [lista, mes])

  const passa = (o: Orc, f: Filtro) =>
    f === 'enviar' ? o.status_visivel === 'rascunho'
      : f === 'aguardando' ? ['enviado', 'visto'].includes(o.status_visivel)
        : f === 'agendar' ? o.status_visivel === 'aprovado' && !o.agendado
          : f === 'encerrados' ? ['recusado', 'cancelado', 'expirado'].includes(o.status_visivel) || (o.status_visivel === 'aprovado' && o.agendado)
            : true
  const visiveis = lista.filter(o => passa(o, filtro))
  const soma = visiveis.reduce((s, o) => s + Number(o.total), 0)

  async function acao(nome: 'enviar' | 'cancelar' | 'agendado', o: Orc) {
    if (demo) { avisoDemo(); return null }
    try {
      const r = await fetch('/api/orcamentos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: nome, id: o.id }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { notificar(j.error || 'Não deu para concluir. Tente de novo.', 'erro'); return null }
      return j
    } catch { notificar('Sem conexão com a internet. Tente de novo.', 'erro'); return null }
  }

  async function enviar(o: Orc) {
    const j = await acao('enviar', o)
    if (!j) return
    const tel = String(j.telefone || '').replace(/\D/g, '')
    if (tel) window.open(`https://wa.me/${tel.length <= 11 ? '55' + tel : tel}?text=${encodeURIComponent(j.texto)}`, '_blank')
    else await copiarTexto(j.texto, 'Paciente sem telefone: a mensagem com o link foi copiada.', 'Paciente sem telefone, e o navegador não deixou copiar a mensagem.')
    carregar()
  }

  async function agendar(o: Orc) {
    const motivo = `Orçamento ${num(o.numero)}: ` + o.itens.map(i => i.descricao).join(', ')
    if (!demo) await acao('agendado', o)
    router.push(comDemo('/agenda?' + new URLSearchParams({ novo: '1', paciente_id: o.paciente_id, ...(o.medico_id ? { medico_id: o.medico_id } : {}), tipo: 'consulta', motivo: motivo.slice(0, 200) })))
  }

  async function cancelar(o: Orc) {
    if (!(await confirmar({ titulo: `Cancelar o orçamento ${num(o.numero)}?`, mensagem: 'Ele some do portal do paciente.', confirmar: 'Cancelar orçamento', cancelar: 'Voltar', perigo: true }))) return
    if (await acao('cancelar', o)) carregar()
  }

  const aba = (id: Filtro, l: string) => ({ id, label: `${l} ${lista.filter(o => passa(o, id)).length}` })

  return (
    <div className="c360-pagina gc">
      <EstiloGestao /><style dangerouslySetInnerHTML={{ __html: '@media (min-width: 761px) { .orc-nome { min-width: 150px; } }' }} />
      <AcoesDoCabecalho><Button icon={Plus} onClick={() => setEditor(NOVO)}>Novo orçamento</Button></AcoesDoCabecalho>
      {!carregando && !erro && lista.length > 0 && <Numeros itens={[
        { rotulo: 'Para enviar', valor: k.enviar.length, nota: 'Ainda em rascunho' }, { rotulo: 'Aguardando resposta', valor: k.aguardando.length, nota: brl(k.aguardando.reduce((s, o) => s + Number(o.total), 0)) },
        { rotulo: 'Falta agendar', valor: k.agendar.length, nota: 'Já aprovados' }, { rotulo: 'Aprovado neste mês', valor: brl(k.aprovadoMes) },
      ]} />}
      <Card padding={0}>
        {carregando ? <div style={{ paddingTop: 16 }}><Esqueleto /></div>
          : erro ? <EmptyState icon={FileText} titulo="Os orçamentos não carregaram" descricao="Confira a conexão com a internet e tente de novo." acao={<Button variant="secondary" onClick={() => { setCarregando(true); carregar() }}>Tentar de novo</Button>} />
            : !lista.length ? <EmptyState icon={FileText} titulo="Nenhum orçamento ainda" descricao="Monte com os procedimentos da clínica e envie pelo WhatsApp. O paciente aprova pelo celular." /> : <>
              <div className="gc-barra"><div className="gc-filtros"><Tabs style={{ marginBottom: 0 }} ativa={filtro} onChange={f => setFiltro(f as Filtro)} tabs={[aba('todos', 'Todos'), aba('enviar', 'Para enviar'), aba('aguardando', 'Aguardando'), aba('agendar', 'Falta agendar'), aba('encerrados', 'Encerrados')]} /></div></div>
              {!visiveis.length ? <EmptyState icon={FileText} titulo="Nenhum orçamento nesta situação" /> : (
                <div className="gc-rolagem"><table className="gc-tabela">
                  <thead><tr><th className="so-grande">Número</th><th>Paciente</th><th className="so-largo">Serviço</th><th className="num">Valor</th><th className="so-largo">Situação</th><th aria-label="Ações" /></tr></thead>
                  <tbody>{visiveis.map(o => {
                    const [texto, tom] = STATUS[o.status_visivel], aberto = ['rascunho', 'enviado', 'visto'].includes(o.status_visivel)
                    const dias = Math.ceil((new Date(o.validade + 'T23:59:59-03:00').getTime() - Date.now()) / 864e5)
                    const situacao = <Badge tone={tom} dot>{o.status_visivel === 'aprovado' && o.agendado ? 'Aprovado e agendado' : texto}</Badge>
                    const nota = o.status_visivel === 'aprovado' ? `Em ${dataBR(o.respondido_em || o.criado_em)}${o.condicao_escolhida ? `, ${o.condicao_escolhida}` : ''}`
                      : o.status_visivel === 'recusado' ? o.motivo_recusa || 'Sem motivo informado'
                        : aberto ? (dias < 0 ? 'Vencido' : dias === 0 ? 'Vence hoje' : dias === 1 ? 'Vence amanhã' : `Vence em ${dias} dias`) : `Validade ${dataBR(o.validade)}`
                    const linkNota = <span className="sub" style={aberto && dias <= 3 ? { color: 'var(--atencao)' } : undefined}>{nota}</span>
                    const servico = o.itens.map(i => i.descricao).join(', ')
                    return (
                      <tr key={o.id} id={'orc-' + o.id}>
                        <td className="so-grande">{num(o.numero)}</td>
                        <td className="forte orc-nome" style={{ whiteSpace: 'normal' }}>{o.paciente?.nome || 'Paciente'}<span className="gc-so-celular" style={{ fontWeight: 400 }}><span className="sub gc-duaslinhas">{servico}</span>{situacao}{linkNota}</span></td>
                        <td className="so-largo corta" title={servico}>{servico}</td>
                        <td className="num forte" style={{ whiteSpace: 'nowrap' }}>{brl(o.total)}</td>
                        <td className="so-largo" style={{ paddingLeft: 20, maxWidth: 260, whiteSpace: 'normal', paddingTop: 6, paddingBottom: 6 }}>{situacao}{linkNota}</td>
                        <td><span className="gc-acoes">
                          {o.status_visivel === 'rascunho' && <button type="button" className="gc-link" onClick={() => enviar(o)}>Enviar</button>}
                          {['enviado', 'visto'].includes(o.status_visivel) && <button type="button" className="gc-link" onClick={() => enviar(o)}>Reenviar</button>}
                          {o.status_visivel === 'aprovado' && !o.agendado && <button type="button" className="gc-link" onClick={() => agendar(o)}>Agendar</button>}
                          {o.status_visivel !== 'aprovado' && <MenuLinha rotulo={`Mais ações para o orçamento ${num(o.numero)}`}>
                            {(aberto || o.status_visivel === 'expirado') && <ItemSuspenso icone={Pencil} onClick={() => setEditor(o)}>Editar</ItemSuspenso>}
                            {aberto && <ItemSuspenso icone={X} onClick={() => cancelar(o)}>Cancelar orçamento</ItemSuspenso>}
                            {['recusado', 'cancelado', 'expirado'].includes(o.status_visivel) && <ItemSuspenso icone={Copy} onClick={() => setEditor({ ...o, id: undefined, validade: undefined })}>Copiar como novo</ItemSuspenso>}
                          </MenuLinha>}
                        </span></td>
                      </tr>
                    )
                  })}</tbody>
                </table></div>
              )}
              <div className="gc-rodape"><span>{visiveis.length} {visiveis.length === 1 ? 'orçamento' : 'orçamentos'}</span><span style={{ marginLeft: 'auto' }}>Total <b style={{ fontWeight: 600, color: 'var(--texto)' }}>{brl(soma)}</b></span></div>
            </>}
      </Card>

      {editor && <EditorOrcamento inicial={editor} demo={demo} onClose={() => setEditor(null)} onSalvo={(enviarDepois, o) => { setEditor(null); carregar().then(() => { if (enviarDepois && o) enviar(o) }) }} />}
    </div>
  )
}

function EditorOrcamento({ inicial, demo, onClose, onSalvo }: { inicial: Partial<Orc>; demo: boolean; onClose: () => void; onSalvo: (enviar: boolean, o?: Orc) => void }) {
  const [pacientes, setPacientes] = useState<{ id: string; nome: string; telefone: string | null }[] | null>(null)
  const [procedimentos, setProcedimentos] = useState<{ id: string; nome: string; valor: number | null }[]>([])
  const [pacienteId, setPacienteId] = useState(inicial.paciente_id || '')
  const [itens, setItens] = useState<ItemOrcamento[]>(inicial.itens?.length ? inicial.itens.map(i => ({ procedimento_id: i.procedimento_id, descricao: i.descricao, quantidade: Number(i.quantidade), valor_unitario: Number(i.valor_unitario) })) : [])
  const [desconto, setDesconto] = useState(String(inicial.desconto || ''))
  const [validade, setValidade] = useState(inicial.validade || new Date(Date.now() + 15 * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }))
  const [condicoes, setCondicoes] = useState<string[]>(inicial.condicoes?.length ? inicial.condicoes : CONDICOES_PADRAO)
  const [novaCond, setNovaCond] = useState('')
  const [obs, setObs] = useState(inicial.observacoes || '')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (demo) {
      setPacientes(PACIENTES_DEMO.map(p => ({ id: p.id, nome: p.nome, telefone: p.telefone })))
      setProcedimentos([{ id: 'p1', nome: 'Consulta clínica', valor: 300 }, { id: 'p2', nome: 'Eletrocardiograma com laudo', valor: 180 }, { id: 'p3', nome: 'Infiltração articular', valor: 360 }])
      return
    }
    fetch('/api/pacientes').then(r => { if (!r.ok) throw new Error(); return r.json() }).then(j => setPacientes(j.pacientes || [])).catch(() => { setPacientes([]); notificar('A lista de pacientes não carregou. Feche e abra de novo.', 'erro') })
    const eu = JSON.parse(localStorage.getItem('clinica_admin') || localStorage.getItem('medico') || 'null')
    const cid = eu?.clinica_id
    if (cid) fetch('/api/procedimentos?clinica_id=' + cid).then(r => r.json()).then(j => setProcedimentos(j.procedimentos || [])).catch(() => {})
  }, [demo])

  const pac = pacientes?.find(p => p.id === pacienteId) || (pacienteId && inicial.paciente && pacienteId === inicial.paciente_id ? { id: pacienteId, ...inicial.paciente } : null)
  const { bruto, total } = totalDe(itens, Number(String(desconto).replace(',', '.')) || 0)
  const setItem = (k: number, campo: keyof ItemOrcamento, v: any) => setItens(l => l.map((i, j) => j === k ? { ...i, [campo]: v } : i))

  async function salvar(enviarDepois: boolean) {
    if (!pacienteId) { notificar('Escolha o paciente.', 'erro'); return }
    if (!itens.some(i => i.descricao.trim())) { notificar('Inclua pelo menos um item.', 'erro'); return }
    if (demo) { avisoDemo(); onClose(); return }
    setSalvando(true)
    try {
      const r = await fetch('/api/orcamentos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        acao: 'salvar', id: inicial.id, paciente_id: pacienteId, medico_id: inicial.medico_id || null, itens,
        desconto: Number(String(desconto).replace(',', '.')) || 0, validade, condicoes, observacoes: obs.trim() || null,
      }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { notificar(j.error || 'O orçamento não foi salvo. Tente de novo.', 'erro'); return }
      notificar(enviarDepois ? 'Orçamento salvo. Abrindo o WhatsApp…' : 'Rascunho salvo')
      onSalvo(enviarDepois, { id: j.id } as Orc)
    } catch { notificar('Sem conexão com a internet. O orçamento não foi salvo.', 'erro') } finally { setSalvando(false) }
  }

  return (
    <Drawer titulo={inicial.id ? `Editar orçamento ${num(inicial.numero || 0)}` : 'Novo orçamento'} onClose={onClose} largura={520}
      rodape={<>
        <Button variant="secondary" onClick={() => salvar(false)} disabled={salvando}>Salvar rascunho</Button>
        <Button icon={Send} onClick={() => salvar(true)} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar e enviar'}</Button>
      </>}>
      <div style={{ display: 'grid', gap: 18 }}>
        <Field label="Paciente"><EscolherPaciente pacientes={pacientes} valor={pac} fixo={!!inicial.id} onEscolher={p => setPacienteId(p?.id || '')} /></Field>

        <div style={{ display: 'grid', gap: 8 }}>
          <span style={{ fontSize: 13.5, fontWeight: 500 }}>Itens</span>
          {itens.map((i, k) => (
            <div key={k} className="orc-item">
              <Input value={i.descricao} onChange={e => setItem(k, 'descricao', e.target.value)} placeholder="Descrição" aria-label={`Descrição do item ${k + 1}`} />
              <Input type="number" min={1} value={String(i.quantidade)} onChange={e => setItem(k, 'quantidade', Number(e.target.value) || 1)} aria-label={`Quantidade do item ${k + 1}`} />
              <Input type="number" min={0} step="0.01" value={String(i.valor_unitario)} onChange={e => setItem(k, 'valor_unitario', Number(e.target.value) || 0)} aria-label={`Valor do item ${k + 1}, em reais`} />
              <IconButton type="button" icon={Trash2} aria-label={`Tirar item ${k + 1}`} title="Tirar item" onClick={() => setItens(l => l.filter((_, j) => j !== k))} />
            </div>
          ))}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {procedimentos.slice(0, 12).map(p => (
              <Chip key={p.id} onClick={() => setItens(l => [...l, { procedimento_id: p.id, descricao: p.nome, quantidade: 1, valor_unitario: Number(p.valor) || 0 }])} icon={Plus}>{p.nome}{p.valor ? `, ${brl(Number(p.valor))}` : ''}</Chip>
            ))}
            <Chip onClick={() => setItens(l => [...l, { descricao: '', quantidade: 1, valor_unitario: 0 }])} icon={Plus}>Outro item</Chip>
          </div>
          {!procedimentos.length && <p className="gc-apoio">Cadastre os procedimentos em Configurações, Clínica, para o preço vir preenchido.</p>}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 12 }}>
          <Field label="Desconto em reais"><Input type="number" min={0} step="0.01" value={desconto} onChange={e => setDesconto(e.target.value)} placeholder="0,00" aria-label="Desconto em reais" /></Field>
          <Field label="Válido até"><Input type="date" value={validade} onChange={e => setValidade(e.target.value)} aria-label="Válido até" /></Field>
        </div>

        <Field label="Formas de pagamento" hint="O paciente escolhe uma ao aprovar.">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {Array.from(new Set([...CONDICOES_PADRAO, ...condicoes])).map(c => (
              <Chip key={c} ativo={condicoes.includes(c)} onClick={() => setCondicoes(l => l.includes(c) ? l.filter(x => x !== c) : [...l, c])}>{c}</Chip>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <Input value={novaCond} onChange={e => setNovaCond(e.target.value)} placeholder="Outra, ex.: cartão em até 6x" aria-label="Outra forma de pagamento" />
            <Button type="button" variant="secondary" size="lg" onClick={() => { const c = novaCond.trim(); if (c) { setCondicoes(l => l.includes(c) ? l : [...l, c]); setNovaCond('') } }}>Incluir</Button>
          </div>
        </Field>

        <Field label="Observações para o paciente (opcional)"><Textarea rows={3} value={obs} onChange={e => setObs(e.target.value)} placeholder="Ex.: preparo, o que está incluso, prazo de retorno" aria-label="Observações para o paciente" /></Field>

        <div style={{ borderTop: '1px solid var(--linha)', paddingTop: 14, display: 'flex', alignItems: 'baseline', gap: 12, fontVariantNumeric: 'tabular-nums' }} aria-live="polite">
          <span style={{ flex: 1, fontSize: 13.5, color: 'var(--texto-2)' }}>{Number(desconto) > 0 ? `Total, com ${brl(bruto - total)} de desconto` : 'Total'}</span>
          <b style={{ fontSize: 23, fontWeight: 600, letterSpacing: '-.02em' }}>{brl(total)}</b>
        </div>
      </div>
      <style dangerouslySetInnerHTML={{ __html: '.orc-item { display: grid; grid-template-columns: minmax(0,1fr) 68px 108px 34px; gap: 8px; align-items: center; } @media (max-width: 520px) { .orc-item { grid-template-columns: 68px minmax(0,1fr) 40px; padding-bottom: 8px; border-bottom: 1px solid var(--linha); } .orc-item > :first-child { grid-column: 1 / -1; } }' }} />
    </Drawer>
  )
}
