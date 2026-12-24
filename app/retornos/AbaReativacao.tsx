'use client'
/** Pacientes sem consulta há 3, 6 ou 12 meses: escolher quem convidar e enviar a campanha pelo WhatsApp. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CircleCheck, Send } from '@/components/icones'
import { Esqueleto } from '@/components/pacientes/base'
import { fmtDataHora, telefoneBonito } from '@/components/retornos/datas'
import { AcoesDoCabecalho, Badge, Button, Card, Checkbox, Chip, EmptyState, Field, Input, Modal, ProgressBar, SearchInput, SegmentedControl, Textarea } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { tokens as T } from '@/lib/design-tokens'
import type { MedicoCtx } from './page'
import { MENSAGEM_PADRAO, inativosDemo, type Inativo } from './tipos'

type Meses = '3' | '6' | '12'
const PAUSA_S = 2.5 // igual a PAUSA_MS do servidor

function tempoDesde(iso: string | null) {
  if (!iso) return 'Nunca consultou'
  const meses = Math.floor((Date.now() - new Date(iso).getTime()) / (30.44 * 86400000))
  if (meses < 12) return `há ${meses} ${meses === 1 ? 'mês' : 'meses'}`
  const anos = Math.floor(meses / 12), resto = meses % 12
  return `há ${anos} ${anos === 1 ? 'ano' : 'anos'}${resto ? ` e ${resto} ${resto === 1 ? 'mês' : 'meses'}` : ''}`
}

export default function AbaReativacao({ medico, demo, onCampanhaCriada, irParaCampanhas }: {
  medico: MedicoCtx; demo: boolean; onCampanhaCriada: () => void; irParaCampanhas: () => void
}) {
  const [meses, setMeses] = useState<Meses>('6')
  const [lista, setLista] = useState<Inativo[]>([])
  const [carregando, setCarregando] = useState(true)
  const [aviso, setAviso] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [modal, setModal] = useState(false)

  const carregar = useCallback(async () => {
    setCarregando(true); setSel(new Set())
    if (demo) { await new Promise(r => setTimeout(r, 350)); setLista(inativosDemo(Number(meses))); setCarregando(false); return }
    try {
      const r = await fetch(`/api/reativacao?medico_id=${medico.id}&meses=${meses}`)
      const j = await r.json()
      if (!r.ok) { setAviso(j.error || 'Não foi possível carregar a lista. Tente de novo.'); setLista([]) } else { setAviso(null); setLista(j.pacientes || []) }
    } catch { setAviso('Sem conexão com a internet. Confira e tente de novo.') }
    setCarregando(false)
  }, [demo, medico.id, meses])
  useEffect(() => { carregar() }, [carregar])

  const q = busca.trim().toLowerCase()
  const visiveis = useMemo(() => lista.filter(p => !q || p.nome.toLowerCase().includes(q)), [lista, q])
  const comTel = visiveis.filter(p => p.telefone)
  const todosMarcados = comTel.length > 0 && comTel.every(p => sel.has(p.id))
  const selecionados = lista.filter(p => sel.has(p.id))

  const alternar = (id: string) => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const alternarTodos = () => setSel(s => {
    const n = new Set(s)
    if (todosMarcados) comTel.forEach(p => n.delete(p.id)); else comTel.forEach(p => n.add(p.id))
    return n
  })

  const n = selecionados.length
  return (
    <>
      <AcoesDoCabecalho><Button icon={Send} disabled={!n} title={n ? undefined : 'Marque quem convidar na lista'} onClick={() => setModal(true)}>{n ? `Convidar ${n}` : 'Convidar'}</Button></AcoesDoCabecalho>
      {aviso && <div className="gc-aviso" role="alert"><span style={{ flex: 1 }}>{aviso}</span><button type="button" className="gc-link" onClick={carregar}>Tentar de novo</button></div>}
      <Card padding={0}>
        <div className="gc-barra">
          <span style={{ fontSize: 13.5, color: 'var(--texto-2)' }}>Sem consulta há</span>
          <SegmentedControl<Meses> value={meses} onChange={setMeses} options={[{ value: '3', label: '3 meses' }, { value: '6', label: '6 meses' }, { value: '12', label: '12 meses' }]} />
          <div className="busca"><SearchInput value={busca} onChange={setBusca} placeholder="Buscar paciente" /></div>
        </div>
        {carregando ? <Esqueleto /> : !lista.length ? (
          <EmptyState icon={CircleCheck} titulo="Ninguém nesta situação" descricao={`Todos passaram por consulta nos últimos ${meses} meses ou já têm algo marcado.`}
            acao={meses !== '12' ? <Button variant="secondary" onClick={() => setMeses(meses === '3' ? '6' : '12')}>Ver {meses === '3' ? '6' : '12'} meses</Button> : undefined} />
        ) : !visiveis.length ? <EmptyState icon={CircleCheck} titulo="Nada encontrado" descricao={`Nenhum paciente com "${busca}".`} acao={<Button variant="secondary" onClick={() => setBusca('')}>Limpar busca</Button>} /> : (
          <div className="gc-rolagem"><table className="gc-tabela">
            <thead><tr><th style={{ width: 34 }}><Checkbox checked={todosMarcados} onChange={alternarTodos} label={<span style={LEITOR}>Marcar todos</span>} /></th><th>Paciente</th><th className="so-largo">Telefone</th><th>Última consulta</th><th className="so-grande">WhatsApp</th></tr></thead>
            <tbody>{visiveis.map(p => (
              <tr key={p.id} data-ativa={sel.has(p.id) || undefined} onClick={() => p.telefone && alternar(p.id)} style={{ cursor: p.telefone ? 'pointer' : 'default' }}>
                <td onClick={e => e.stopPropagation()}>{p.telefone && <Checkbox checked={sel.has(p.id)} onChange={() => alternar(p.id)} label={<span style={LEITOR}>Marcar {p.nome}</span>} />}</td>
                <td className="forte" style={{ whiteSpace: 'normal' }}>{p.nome}<span className="sub gc-so-celular">{telefoneBonito(p.telefone)}</span></td>
                <td className="so-largo">{p.telefone ? telefoneBonito(p.telefone) : <Badge tone="warning" dot>Sem telefone</Badge>}</td>
                <td>{p.nunca_consultou ? 'Nunca consultou' : <>{tempoDesde(p.ultima_visita)}<span className="sub">{fmtDataHora(p.ultima_visita)}</span></>}</td>
                <td className="so-grande">{p.janela_aberta ? <Badge tone="success" dot>Conversou nas últimas 24h</Badge> : <span style={{ color: 'var(--texto-3)' }}>Sem conversa recente</span>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        {!carregando && lista.length > 0 && (
          <div className="gc-rodape"><span aria-live="polite">{n ? `${n} de ${visiveis.length} ${n === 1 ? 'marcado' : 'marcados'}` : `${visiveis.length} ${visiveis.length === 1 ? 'paciente' : 'pacientes'}`}{visiveis.length !== comTel.length ? `, ${visiveis.length - comTel.length} sem telefone` : ''}</span>{n > 0 && <button type="button" className="gc-link" onClick={() => setSel(new Set())}>Limpar</button>}<span style={{ marginLeft: 'auto' }}>Fica de fora quem já tem consulta marcada.</span></div>
        )}
      </Card>

      {modal && (
        <ModalCampanha medico={medico} demo={demo} meses={Number(meses)} destinatarios={selecionados}
          onFechar={(concluiu) => { setModal(false); if (concluiu) { setSel(new Set()); onCampanhaCriada() } }}
          irParaCampanhas={() => { setModal(false); setSel(new Set()); onCampanhaCriada(); irParaCampanhas() }} />
      )}
    </>
  )
}

const LEITOR: React.CSSProperties = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }

// ── Modal de campanha: editar → confirmar → enviando ───────────────────────

type Etapa = 'editar' | 'confirmar' | 'enviando' | 'fim'

function ModalCampanha({ medico, demo, meses, destinatarios, onFechar, irParaCampanhas }: {
  medico: MedicoCtx; demo: boolean; meses: number; destinatarios: Inativo[]
  onFechar: (concluiu: boolean) => void; irParaCampanhas: () => void
}) {
  const [etapa, setEtapa] = useState<Etapa>('editar')
  const [nome, setNome] = useState(`Reativação, ${meses} meses`)
  const [mensagem, setMensagem] = useState(MENSAGEM_PADRAO)
  const [prog, setProg] = useState({ total: destinatarios.length, enviados: 0, falhas: 0, restantes: destinatarios.length })
  const [foraHorario, setForaHorario] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const parar = useRef(false)
  const caixaRef = useRef<HTMLDivElement>(null)

  const total = destinatarios.length
  const janelaAberta = destinatarios.filter(d => d.janela_aberta).length
  const minutos = Math.max(1, Math.ceil((total * (PAUSA_S + 0.6)) / 60))
  const medicoTitulo = !medico.nome ? '' : /^(dr|dra)\.?\s/i.test(medico.nome) ? medico.nome : `Dr(a). ${medico.nome}`
  const primeiro = destinatarios[0]
  const previa = mensagem.replace(/\{(\w+)\}/g, (_, k) => ({
    nome: (primeiro?.nome || '').split(' ')[0], medico: medicoTitulo, clinica: medico.clinicaNome || medicoTitulo,
  } as Record<string, string>)[k] ?? '')

  const inserir = (v: string) => {
    const el = caixaRef.current?.querySelector('textarea')
    if (!el) { setMensagem(m => m + v); return }
    const i = el.selectionStart ?? mensagem.length, f = el.selectionEnd ?? i
    const novo = mensagem.slice(0, i) + v + mensagem.slice(f)
    setMensagem(novo)
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(i + v.length, i + v.length) })
  }

  const enviar = async () => {
    setEtapa('enviando'); setErro(null); parar.current = false
    if (demo) {
      let env = 0, fal = 0
      for (let i = 0; i < total; i++) {
        if (parar.current) break
        await new Promise(r => setTimeout(r, 260))
        if (Math.random() < 0.08) fal++; else env++
        setProg({ total, enviados: env, falhas: fal, restantes: total - env - fal })
      }
      setEtapa('fim'); notificar('Demonstração: nenhuma mensagem foi enviada.')
      return
    }
    try {
      let r = await fetch('/api/reativacao', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ medico_id: medico.id, nome, mensagem, meses, paciente_ids: destinatarios.map(d => d.id) }),
      })
      let j = await r.json()
      if (!r.ok) { setErro(j.error || 'A campanha não foi criada. Tente de novo.'); setEtapa('confirmar'); return }
      const id = j.campanha.id
      const tot = j.campanha.total_destinatarios || total
      let enviados = j.enviados || 0, falhas = j.falhas || 0
      setProg({ total: tot, enviados, falhas, restantes: j.restantes })
      while (!j.concluida && !j.foraHorario && !parar.current) {
        r = await fetch('/api/reativacao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'continuar', campanha_id: id }) })
        j = await r.json()
        if (!r.ok) { setErro(j.error || 'Envio interrompido'); break }
        enviados += j.enviados || 0; falhas += j.falhas || 0
        setProg({ total: tot, enviados, falhas, restantes: j.restantes })
      }
      if (j.foraHorario) setForaHorario(true)
      setEtapa('fim')
    } catch {
      setErro('Sem conexão com a internet. O que faltou será enviado automaticamente no próximo envio do dia, às 10h.'); setEtapa('fim')
    }
  }

  const fechar = async () => {
    if (etapa === 'enviando') {
      const ok = await confirmar({
        titulo: 'Interromper o envio?', confirmar: 'Interromper', perigo: true,
        mensagem: 'As mensagens que faltam ficam na fila e serão enviadas automaticamente no próximo envio do dia, às 10h.',
      })
      if (!ok) return
      parar.current = true
    }
    onFechar(etapa !== 'editar' && etapa !== 'confirmar')
  }

  const feitos = prog.enviados + prog.falhas
  const pct = prog.total ? (feitos / prog.total) * 100 : 0

  return (
    <Modal titulo={etapa === 'editar' ? 'Convidar pacientes' : etapa === 'confirmar' ? 'Confirmar envio' : etapa === 'enviando' ? 'Enviando campanha' : 'Campanha enviada'}
      onClose={fechar} largura={etapa === 'editar' ? 760 : 520}
      rodape={etapa === 'editar' ? <>
        <Button variant="secondary" onClick={fechar}>Cancelar</Button>
        <Button disabled={mensagem.trim().length < 10 || !nome.trim()} onClick={() => setEtapa('confirmar')}>Continuar</Button>
      </> : etapa === 'confirmar' ? <>
        <Button variant="secondary" onClick={() => setEtapa('editar')}>Voltar</Button>
        <Button icon={Send} onClick={enviar}>Enviar para {total}</Button>
      </> : etapa === 'enviando' ? <>
        <Button variant="secondary" onClick={fechar}>Interromper</Button>
      </> : <>
        <Button variant="secondary" onClick={() => onFechar(true)}>Fechar</Button>
        <Button onClick={irParaCampanhas}>Ver campanhas</Button>
      </>}>

      {etapa === 'editar' && (
        <div className="ret-camp-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1fr)', gap: 18 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
            <Field label="Nome da campanha"><Input value={nome} onChange={e => setNome(e.target.value)} maxLength={120} /></Field>
            <Field label="Mensagem">
              <div ref={caixaRef} style={{ display: 'flex' }}><Textarea rows={8} value={mensagem} onChange={e => setMensagem(e.target.value)} maxLength={1000} /></div>
            </Field>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, color: 'var(--texto-2)', marginRight: 2 }}>Inserir:</span>
              {['{nome}', '{medico}', '{clinica}'].map(v => <Chip key={v} onClick={() => inserir(v)} style={{ height: 28 }}>{v}</Chip>)}
              <span style={{ marginLeft: 'auto', fontSize: 12, color: T.text.tertiary }}>{mensagem.length} de 1000</span>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--texto-2)' }}>Como {primeiro?.nome} vai ver</span>
            <div style={{ borderRadius: 12, background: T.whatsapp.chatPattern, padding: 14, minHeight: 150 }}>
              <div style={{ marginLeft: 'auto', maxWidth: '92%', background: T.whatsapp.bubble, borderRadius: '12px 12px 4px 12px', padding: '8px 11px 6px', fontSize: 13, lineHeight: 1.45, color: T.text.chatPrimary, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                {previa}
                <div style={{ textAlign: 'right', fontSize: 11.5, color: T.text.chatSecondary, marginTop: 3 }}>10:00</div>
              </div>
            </div>
            <AvisoJanela total={total} janelaAberta={janelaAberta} />
          </div>
          <style dangerouslySetInnerHTML={{ __html: `@media (max-width: 720px) { .ret-camp-grid { grid-template-columns: minmax(0, 1fr) !important; } }` }} />
        </div>
      )}

      {etapa === 'confirmar' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
            {[
              { l: 'Destinatários', v: String(total) },
              { l: 'Tempo estimado', v: `${minutos} min` },
              { l: 'Conversa recente', v: `${janelaAberta} de ${total}` },
            ].map(x => (
              <div key={x.l} style={{ border: '1px solid var(--contorno)', borderRadius: 10, padding: '10px 12px', minWidth: 0 }}>
                <div style={{ fontSize: 12, color: 'var(--texto-2)', fontWeight: 600 }}>{x.l}</div>
                <div style={{ fontSize: 18, fontWeight: 600, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>{x.v}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 13, color: 'var(--texto-2)', lineHeight: 1.55 }}>
            A campanha <b>{nome}</b> será enviada pelo WhatsApp da clínica, uma mensagem a cada {String(PAUSA_S).replace('.', ',')} segundos, só entre 8h e 20h.
            Mantenha esta janela aberta até o fim. Se fechar, o que faltar sai no próximo envio do dia, às 10h.
            Cada mensagem aparece em Mensagens, e as respostas chegam lá.
          </div>
          <AvisoJanela total={total} janelaAberta={janelaAberta} />
          {erro && <p className="gc-erro" role="alert">{erro}</p>}
        </div>
      )}

      {(etapa === 'enviando' || etapa === 'fim') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={{ fontSize: 24, fontWeight: 600, letterSpacing: '-.03em', fontVariantNumeric: 'tabular-nums' }}>{feitos}</span>
            <span style={{ fontSize: 14, color: 'var(--texto-2)' }}>de {prog.total}</span>
          </div>
          <ProgressBar valor={pct} altura={8} cor={etapa === 'fim' ? 'var(--ok-ponto)' : undefined} />
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13 }}>
            <Badge tone="success" dot>{prog.enviados} enviadas</Badge>
            <Badge tone={prog.falhas ? 'danger' : 'neutral'} dot>{prog.falhas} falhas</Badge>
            {prog.restantes > 0 && <Badge dot>{prog.restantes} na fila</Badge>}
          </div>
          {etapa === 'enviando' && <div style={{ fontSize: 12.5, color: 'var(--texto-2)' }}>Enviando com pausa entre as mensagens, para proteger o número da clínica.</div>}
          {foraHorario && (
            <div className="gc-aviso">
              Os envios só saem entre 8h e 20h. O que faltou ficou na fila e sai amanhã às 10h.
            </div>
          )}
          {etapa === 'fim' && prog.falhas > 0 && (
            <div style={{ fontSize: 12.5, color: 'var(--texto-2)', lineHeight: 1.45 }}>
              Falhas costumam ser telefones inválidos ou contatos fora da janela de 24h do WhatsApp. Veja o motivo de cada uma no histórico da campanha.
            </div>
          )}
          {erro && <p className="gc-erro" role="alert">{erro}</p>}
        </div>
      )}
    </Modal>
  )
}

function AvisoJanela({ total, janelaAberta }: { total: number; janelaAberta: number }) {
  const fora = total - janelaAberta
  if (fora <= 0) return null
  return (
    <div className="gc-aviso">
      <span>
        <b>Regra do WhatsApp:</b> mensagem de texto livre só é entregue a quem falou com a clínica nas últimas 24h.
        {' '}{fora === total ? 'Nenhum destinatário selecionado tem' : `${fora} dos ${total} destinatários não ${fora === 1 ? 'tem' : 'têm'}`} conversa recente. Para eles, é preciso usar uma <b>mensagem pré-aprovada pelo WhatsApp</b>; sem ela, o envio pode falhar.
      </span>
    </div>
  )
}
