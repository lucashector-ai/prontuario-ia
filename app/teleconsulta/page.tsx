'use client'
import { FILTRO_APOIO } from '@/lib/cargos'
import { COLUNAS_MEDICO } from '@/lib/medico-colunas'
import { useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import type { LucideIcon } from '@/components/icones'
import { CalendarPlus, Check, ChevronDown, Copy, FileText, Link2, MessageCircle, PhoneOff, Video, VideoOff, Zap } from '@/components/icones'
import { supabase } from '@/lib/supabase'
import { usePageHeader } from '@/components/shell/header-context'
import { AcoesDoCabecalho, Badge, Button, Card, EmptyState, Icon, IconButton, Input, type BadgeTone } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { textoConvite } from '@/components/sala/regras'
import { copiarTexto } from '@/lib/copiar'
import { avisoDemo, comDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'
import { PACIENTES_DEMO } from '@/lib/demo-dados'

// ── Modo demonstração: salas e agendamentos fictícios (nada é gravado) ──
function dadosDemoTele() {
  const p = (i: number) => ({ nome: PACIENTES_DEMO[i].nome, telefone: PACIENTES_DEMO[i].telefone })
  const min = (n: number) => new Date(Date.now() + n * 60000).toISOString()
  const proxHora = new Date(); proxHora.setMinutes(proxHora.getMinutes() < 30 ? 30 : 60, 0, 0)
  const salas = [
    { id: 'demo-tele-1', sala_id: 'demoa1b2c3', titulo: 'Consulta - K7Q2', status: 'em_andamento', criado_em: min(-12), iniciada_em: min(-9), pacientes: p(10) },
    { id: 'demo-tele-2', sala_id: 'demod4e5f6', titulo: 'Consulta - M3X8', status: 'aguardando', criado_em: min(-3), pacientes: p(5) },
    { id: 'demo-tele-3', sala_id: 'demog7h8i9', titulo: 'Consulta - R5T1', status: 'encerrada', criado_em: min(-60 * 26), encerrada_em: min(-60 * 25), duracao_segundos: 1140, pacientes: p(1) },
    { id: 'demo-tele-4', sala_id: 'demoj1k2l3', titulo: 'Consulta - W9P4', status: 'encerrada', criado_em: min(-60 * 74), encerrada_em: min(-60 * 73), duracao_segundos: 960, pacientes: p(7) },
  ]
  const ag = (id: string, quando: string, i: number, motivo: string) => ({ id, data_hora: quando, motivo, meet_link: '/sala/' + id, status: i === 3 ? 'confirmado' : 'agendado', pacientes: p(i) })
  const amanha = new Date(); amanha.setDate(amanha.getDate() + 1); amanha.setHours(10, 0, 0, 0)
  const agendadas = [
    ag('demo-ag-tele-1', proxHora.toISOString(), 3, 'Retorno com exames'),
    ag('demo-ag-tele-2', amanha.toISOString(), 9, 'Retorno de rinite alérgica'),
  ]
  return { salas, agendadas }
}

const linkSala = (salaId: string) => window.location.origin + '/sala/' + salaId
const codigoSala = (salaId: string) => (salaId || '').slice(0, 3).toUpperCase() + '-' + (salaId || '').slice(3, 7).toUpperCase()
const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** "Hoje", "Amanhã", "Seg, 28" */
function rotuloDia(iso: string) {
  const d = new Date(iso), hoje = new Date()
  const amanha = new Date(); amanha.setDate(hoje.getDate() + 1)
  if (d.toDateString() === hoje.toDateString()) return 'Hoje'
  if (d.toDateString() === amanha.toDateString()) return 'Amanhã'
  const t = d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' }).replace('.', '')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** "Entra em 20 min", "Entra hoje às 15:20" */
function quandoEntra(iso: string) {
  const min = Math.round((new Date(iso).getTime() - Date.now()) / 60000)
  if (min <= 0) return `Horário marcado: ${hora(iso)}`
  if (min < 60) return `Entra às ${hora(iso)}, em ${min} min`
  const dia = rotuloDia(iso)
  return `Entra ${/^(Hoje|Amanhã)/.test(dia) ? dia.toLowerCase() : `em ${dia.toLowerCase()},`} às ${hora(iso)}`
}

const SELOS: Record<string, [string, BadgeTone]> = { confirmado: ['Confirmada', 'success'], realizado: ['Realizada', 'neutral'], faltou: ['Faltou', 'danger'] }
function SeloDaAgenda({ status }: { status: string }) {
  const [texto, tom] = SELOS[status] || ['A confirmar', 'warning']
  return <Badge tone={tom} dot>{texto}</Badge>
}

export default function Teleconsulta() {
  const router = useRouter()
  const [medico, setMedico] = useState<any>(null)
  const [semMedico, setSemMedico] = useState(false)
  const [salas, setSalas] = useState<any[]>([])
  const [agendadas, setAgendadas] = useState<any[]>([])
  const [carregando, setCarregando] = useState(true)
  const [criando, setCriando] = useState(false)
  const [menuNovo, setMenuNovo] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [copiado, setCopiado] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const demo = useRef(false)
  // Na demonstração a sala abre em modo de exemplo: sem câmera, sem microfone e sem chamada real
  const abrirSala = (url: string) => {
    if (demo.current && url.endsWith('/historico')) { avisoDemo('Demonstração: não há registro para abrir.'); return }
    window.open(comDemo(url), '_blank')
  }

  useEffect(() => {
    (async () => {
      if (ehDemo()) {
        demo.current = true
        const d = dadosDemoTele()
        setMedico(MEDICO_DEMO); setSalas(d.salas); setAgendadas(d.agendadas); setCarregando(false)
        return
      }
      const ca = localStorage.getItem('clinica_admin')
      if (ca) {
        const admin = JSON.parse(ca)
        if (!admin.clinica_id) { router.push('/admin'); return }
        // Busca primeiro medico ativo da clinica
        const { data: primeiroMedico } = await supabase
          .from('medicos').select(COLUNAS_MEDICO)
          .eq('clinica_id', admin.clinica_id).not('cargo', 'in', FILTRO_APOIO).eq('ativo', true)
          .order('criado_em', { ascending: true }).limit(1).maybeSingle()
        if (!primeiroMedico) { setSemMedico(true); return }
        setMedico(primeiroMedico)
        carregar(primeiroMedico.id)
        return
      }
      const m = localStorage.getItem('medico')
      if (!m) { router.push('/login'); return }
      const med = JSON.parse(m); setMedico(med)
      carregar(med.id)
    })()
  }, [router])

  useEffect(() => {
    if (!menuNovo) return
    const h = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuNovo(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setMenuNovo(false); menuRef.current?.querySelector('button')?.focus() } }
    document.addEventListener('mousedown', h); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', esc) }
  }, [menuNovo])

  const carregar = useCallback(async (mid: string) => {
    const [r, ags] = await Promise.all([
      fetch('/api/teleconsulta?medico_id=' + mid).then(x => x.json()).catch(() => ({})),
      supabase.from('agendamentos').select('id, data_hora, motivo, meet_link, status, pacientes:paciente_id(nome, telefone)')
        .eq('medico_id', mid).not('meet_link', 'is', null).neq('status', 'cancelado')
        .gte('data_hora', new Date(Date.now() - 30 * 60000).toISOString()).order('data_hora').limit(6),
    ])
    setSalas(r.teleconsultas || [])
    setAgendadas(ags.data || [])
    setCarregando(false)
  }, [])

  const criarSala = async (abrir: boolean) => {
    if (!medico || criando) return
    if (demo.current) { setMenuNovo(false); avisoDemo(); return }
    setCriando(true); setMenuNovo(false)
    const cod = Math.random().toString(36).slice(-4).toUpperCase()
    const d = await fetch('/api/teleconsulta', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ medico_id: medico.id, titulo: 'Consulta - ' + cod })
    }).then(r => r.json()).catch(() => ({}))
    if (d.teleconsulta) {
      // Copia antes de abrir a sala: depois a outra aba fica em foco e o navegador recusa a cópia
      await copiarTexto(linkSala(d.teleconsulta.sala_id), abrir ? 'Sala criada e link copiado' : 'Link copiado. Agora é só enviar ao paciente', 'A sala foi criada, mas o link não foi copiado. Copie pela lista de salas.')
      if (abrir && !window.open('/sala/' + d.teleconsulta.sala_id, '_blank')) notificar('O navegador bloqueou a nova janela. Entre pela lista de salas.', 'erro')
      await carregar(medico.id)
    } else {
      notificar('A sala não foi criada. Confira a internet e tente de novo.', 'erro')
    }
    setCriando(false)
  }

  const entrarComCodigo = () => {
    const v = codigo.trim()
    if (!v) return
    // Aceita link completo (…/sala/<id>) ou o próprio id da sala
    const m = v.match(/\/sala\/([^/?#\s]+)/)
    const id = m ? m[1] : v.replace(/\s/g, '')
    abrirSala('/sala/' + id)
    setCodigo('')
  }

  const copiar = (link: string) => {
    const completo = link.startsWith('/') ? window.location.origin + link : link
    copiarTexto(completo, 'Link copiado', 'Não foi possível copiar o link neste navegador.').then(ok => { if (ok) { setCopiado(link); setTimeout(() => setCopiado(null), 2000) } })
  }

  const enviarWpp = async (pac: { telefone?: string } | undefined, link: string) => {
    if (demo.current) { avisoDemo('Demonstração: nenhuma mensagem foi enviada.'); return }
    const msgTxt = textoConvite(medico.nome, link)
    if (pac?.telefone) {
      const r = await fetch('/api/whatsapp/enviar', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ telefone: pac.telefone, texto: msgTxt, medico_id: medico.id })
      }).catch(() => null)
      const d = r ? await r.json().catch(() => ({})) : {}
      if (r?.ok && !d.error) notificar('Convite enviado no WhatsApp')
      else notificar('O WhatsApp não enviou. Copie o link e mande para o paciente.', 'erro')
    } else {
      await copiarTexto(msgTxt, 'Paciente sem telefone. A mensagem foi copiada para você enviar.', 'Paciente sem telefone, e o navegador não deixou copiar a mensagem.')
    }
  }

  const encerrar = async (id: string) => {
    if (!(await confirmar({ titulo: 'Encerrar esta sala?', mensagem: 'O link deixa de funcionar e quem estiver na chamada é desconectado.', confirmar: 'Encerrar sala', perigo: true }))) return
    if (demo.current) {
      setSalas(l => l.map(x => x.id === id ? { ...x, status: 'encerrada', encerrada_em: new Date().toISOString() } : x))
      avisoDemo(); return
    }
    const { error } = await supabase.from('teleconsultas').update({ status: 'encerrada', encerrada_em: new Date().toISOString() }).eq('id', id)
    if (error) { notificar('A sala não foi encerrada e o link ainda funciona. Tente de novo.', 'erro'); return }
    carregar(medico.id)
    notificar('Sala encerrada')
  }

  const ativas = salas.filter(s => s.status !== 'encerrada')
  const seteDias = Date.now() - 7 * 86400000
  const encerradas = salas.filter(s => s.status === 'encerrada' && new Date(s.encerrada_em || s.criado_em).getTime() > seteDias).slice(0, 6)
  const proxima = agendadas[0]
  const agendar = () => router.push(comDemo('/agenda?nova_teleconsulta=1'))

  usePageHeader('Teleconsulta', carregando || semMedico ? undefined : ativas.length ? `${ativas.length} ${ativas.length === 1 ? 'sala aberta' : 'salas abertas'}` : 'Nenhuma sala aberta')

  if (!medico && !semMedico) return (
    <div className="c360-pagina tele">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="tele-coluna"><div className="c360-skel" style={{ height: 150, borderRadius: 16 }} /><div className="c360-skel" style={{ height: 220, borderRadius: 16 }} /></div>
      <div className="c360-skel" style={{ height: 260, borderRadius: 16 }} />
    </div>
  )

  if (semMedico) return (
    <div className="c360-pagina" style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <EmptyState
        icon={VideoOff}
        titulo="Nenhum médico ativo na clínica"
        descricao="A teleconsulta é feita em nome de um médico. Cadastre ou reative um médico em Minha clínica para começar."
        acao={<Button onClick={() => router.push(comDemo('/minha-clinica'))}>Ir para Minha clínica</Button>}
      />
    </div>
  )

  const opcoesNovo: { icon: LucideIcon; label: string; desc: string; fn: () => void }[] = [
    { icon: Zap, label: 'Iniciar agora', desc: 'Abre a sala e copia o link', fn: () => criarSala(true) },
    { icon: CalendarPlus, label: 'Agendar para depois', desc: 'Marca na agenda com link de vídeo', fn: agendar },
    { icon: Link2, label: 'Criar link para enviar', desc: 'Cria a sala sem entrar agora', fn: () => criarSala(false) },
  ]

  return (
    <div className="c360-pagina tele">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <AcoesDoCabecalho>
        <div ref={menuRef} style={{ position: 'relative' }}>
          <Button icon={Video} iconRight={ChevronDown} onClick={() => setMenuNovo(!menuNovo)} disabled={criando} aria-expanded={menuNovo} aria-haspopup="true">{criando ? 'Criando sala' : 'Nova teleconsulta'}</Button>
          {menuNovo && (
            <div className="tele-menu">
              {opcoesNovo.map(o => <button key={o.label} type="button" onClick={o.fn}><Icon icon={o.icon} size={18} color="var(--icone)" /><span><b>{o.label}</b><small>{o.desc}</small></span></button>)}
            </div>
          )}
        </div>
      </AcoesDoCabecalho>

      <div className="tele-coluna">
        <section className="tele-proxima" aria-label="Próxima teleconsulta">
          {proxima ? (
            <>
              <span className="iniciais" aria-hidden>{(proxima.pacientes?.nome || 'P').split(' ').slice(0, 2).map((w: string) => w[0]).join('').toUpperCase()}</span>
              <div className="quem">
                <h2>{proxima.pacientes?.nome || 'Paciente'}</h2>
                <p>{quandoEntra(proxima.data_hora)}{proxima.motivo ? `. ${proxima.motivo}` : ''}</p>
              </div>
              <div className="botoes">
                <button type="button" className="branco" onClick={() => abrirSala(proxima.meet_link)}><Video size={17} aria-hidden />Abrir a sala</button>
                <button type="button" onClick={() => enviarWpp(proxima.pacientes, proxima.meet_link)}><MessageCircle size={17} aria-hidden />Enviar convite</button>
                <button type="button" onClick={() => copiar(proxima.meet_link)}>{copiado === proxima.meet_link ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />}{copiado === proxima.meet_link ? 'Link copiado' : 'Copiar link'}</button>
              </div>
            </>
          ) : (
            <>
              <div className="quem"><h2>{carregando ? 'Buscando sua agenda' : 'Nenhuma teleconsulta marcada'}</h2>{!carregando && <p>Marque na agenda com vídeo e o link fica pronto para enviar.</p>}</div>
              {!carregando && <div className="botoes"><button type="button" className="branco" onClick={agendar}><CalendarPlus size={17} aria-hidden />Agendar teleconsulta</button></div>}
            </>
          )}
        </section>

        <Card titulo="Salas abertas">
          {carregando ? <div style={{ display: 'grid', gap: 8 }}>{[0, 1].map(i => <div key={i} className="c360-skel" style={{ height: 44, borderRadius: 10 }} />)}</div>
            : !ativas.length ? <EmptyState icon={Video} titulo="Nenhuma sala aberta" descricao="Crie uma em Nova teleconsulta. Ela fica aqui enquanto estiver aberta." />
            : <ul className="tele-lista">{ativas.map(s => {
              const andamento = s.status === 'em_andamento'
              const desde = Math.max(1, Math.round((Date.now() - new Date(s.iniciada_em || s.criado_em).getTime()) / 60000))
              const nome = s.pacientes?.nome || s.titulo || 'Sala sem paciente', link = '/sala/' + s.sala_id
              return (
                <li key={s.id} className="aberta">
                  <span className="nome"><b>{nome}</b><small>Código {codigoSala(s.sala_id)}, {andamento ? `em chamada há ${tempo(desde)}` : `criada há ${tempo(desde)}`}</small></span>
                  <Badge tone={andamento ? 'success' : 'warning'} dot>{andamento ? 'Em andamento' : 'Esperando o paciente'}</Badge>
                  <span className="acoes">
                    <Button variant="secondary" onClick={() => abrirSala(link)}>{andamento ? 'Voltar à sala' : 'Entrar'}</Button>
                    <IconButton icon={copiado === link ? Check : Copy} title="Copiar link" aria-label={copiado === link ? 'Link copiado' : `Copiar link da sala de ${nome}`} onClick={() => copiar(link)} />
                    <IconButton icon={MessageCircle} title="Enviar por WhatsApp" aria-label={`Enviar convite por WhatsApp para ${nome}`} onClick={() => enviarWpp(s.pacientes, linkSala(s.sala_id))} />
                    <IconButton icon={PhoneOff} tone="danger" title="Encerrar sala" aria-label={`Encerrar a sala de ${nome}`} onClick={() => encerrar(s.id)} />
                  </span>
                </li>
              )
            })}</ul>}
        </Card>

        <Card titulo="Encerradas nos últimos 7 dias">
          {carregando ? <div className="c360-skel" style={{ height: 90, borderRadius: 10 }} />
            : !encerradas.length ? <p className="tele-vazio">Nenhuma teleconsulta encerrada na última semana.</p> : (
              <table className="tele-tabela">
                <thead><tr><th>Paciente</th><th>Dia</th><th className="so-largo">Duração</th><th><span className="sr-only">Registro</span></th></tr></thead>
                <tbody>{encerradas.map(e => (
                  <tr key={e.id}>
                    <td className="forte">{e.pacientes?.nome || e.titulo || 'Teleconsulta'}</td>
                    <td>{new Date(e.encerrada_em || e.criado_em).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')}</td>
                    <td className="so-largo">{e.duracao_segundos ? tempo(Math.max(1, Math.round(e.duracao_segundos / 60))) : 'Não registrada'}</td>
                    <td style={{ textAlign: 'right' }}><Button variant="ghost" size="sm" icon={FileText} onClick={() => abrirSala('/sala/' + e.sala_id + '/historico')}>Registro</Button></td>
                  </tr>
                ))}</tbody>
              </table>
            )}
        </Card>
      </div>

      <div className="tele-coluna tele-lado">
        <Card titulo="Agendadas" acao={<Button variant="ghost" size="sm" onClick={agendar}>Agendar</Button>}>
          {carregando ? <div className="c360-skel" style={{ height: 90, borderRadius: 10 }} />
            : !agendadas.length ? <p className="tele-vazio">Nenhuma teleconsulta nos próximos dias.</p>
            : <ul className="tele-lista">{agendadas.map(a => (
              <li key={a.id}>
                <span className="nome"><b>{a.pacientes?.nome || 'Paciente'}</b><span className="quando"><small>{rotuloDia(a.data_hora)}, {hora(a.data_hora)}</small><SeloDaAgenda status={a.status} /></span></span>
                <IconButton icon={copiado === a.meet_link ? Check : Copy} title="Copiar link" aria-label={copiado === a.meet_link ? 'Link copiado' : `Copiar link de ${a.pacientes?.nome || 'paciente'}`} onClick={() => copiar(a.meet_link)} />
                <IconButton icon={Video} title="Abrir a sala" aria-label={`Abrir a sala de ${a.pacientes?.nome || 'paciente'}`} onClick={() => abrirSala(a.meet_link)} />
              </li>
            ))}</ul>}
        </Card>

        <Card titulo="Entrar com código">
          <form onSubmit={e => { e.preventDefault(); entrarComCodigo() }} style={{ display: 'flex', gap: 8 }}>
            <Input value={codigo} onChange={e => setCodigo(e.target.value)} placeholder="Link ou código da sala" aria-label="Link ou código da sala" style={{ flex: 1, minWidth: 0 }} />
            <Button type="submit" variant="secondary" disabled={!codigo.trim()}>Entrar</Button>
          </form>
          <p className="tele-vazio" style={{ marginTop: 12 }}>O paciente entra pelo link, no celular ou no computador, sem instalar nada.</p>
        </Card>
      </div>
    </div>
  )
}

const tempo = (min: number) => min < 60 ? `${min} min` : min < 1440 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} ${min < 2880 ? 'dia' : 'dias'}`

const CSS = `
.tele { display: grid; grid-template-columns: minmax(0,1fr) 312px; gap: 16px; align-items: start; }
.tele-coluna { display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; min-width: 0; }
.tele-proxima { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 20px; min-height: 330px; box-sizing: border-box; padding: 28px 24px; border-radius: 16px; background: var(--tela-azul); color: #fff; }
.tele-proxima .iniciais { width: 72px; height: 72px; flex: none; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.18); font-size: 24px; font-weight: 500; }
.tele-proxima .quem { min-width: 0; max-width: 100%; }
.tele-proxima h2 { margin: 0; font-size: clamp(24px, 2.6vw, 34px); font-weight: 500; letter-spacing: -.04em; line-height: 1.1; overflow-wrap: anywhere; }
.tele-proxima p { margin: 7px 0 0; font-size: 15px; }
.tele-proxima .botoes { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
.tele-proxima button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 16px; border: 0; border-radius: 10px; background: rgba(255,255,255,.18); color: #fff; font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; transition: background-color .2s; }
.tele-proxima button:hover { background: rgba(255,255,255,.28); } .tele-proxima button.branco { background: #fff; color: var(--tinta); } .tele-proxima button.branco:hover { background: #EEF3FF; }
.tele-proxima button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.tele-menu { position: absolute; top: calc(100% + 8px); right: 0; width: 286px; max-width: calc(100vw - 32px); box-sizing: border-box; padding: 6px; z-index: 50; background: #fff; border: 1px solid var(--linha); border-radius: 12px; box-shadow: 0 12px 32px -12px rgba(29,42,68,.28); }
.tele-menu button { display: flex; align-items: center; gap: 12px; width: 100%; padding: 10px; border: 0; border-radius: 8px; background: none; font: inherit; text-align: left; cursor: pointer; color: var(--texto); } .tele-menu button:hover { background: var(--apagado); }
.tele-menu b { display: block; font-size: 13.5px; font-weight: 500; } .tele-menu small, .tele-lista small { display: block; font-size: 12.5px; color: var(--texto-3); }
.tele-lista { list-style: none; margin: 0; padding: 0; }
.tele-lista .quando { display: flex; flex-wrap: wrap; align-items: center; gap: 0 12px; }
.tele-lista li { display: flex; align-items: center; gap: 4px; min-height: 57px; padding: 6px 0; border-bottom: 1px solid var(--linha); } .tele-lista li:last-child { border-bottom: 0; }
.tele-lista li.aberta { gap: 16px; }
.tele-lista .nome { flex: 1; min-width: 0; } .tele-lista b { display: block; font-size: 13.5px; font-weight: 500; color: var(--texto); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tele-lista .acoes { display: flex; align-items: center; gap: 4px; }
.tele-vazio { margin: 0; font-size: 13px; line-height: 1.45; color: var(--texto-3); }
.tele-tabela { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 13.5px; font-variant-numeric: tabular-nums; }
.tele-tabela th { height: 34px; padding: 0 8px; text-align: left; font-weight: 400; font-size: 13px; color: var(--texto-2); background: var(--apagado); }
.tele-tabela th:first-child { border-radius: 10px 0 0 10px; } .tele-tabela th:last-child { border-radius: 0 10px 10px 0; }
.tele-tabela td { height: 45px; padding: 0 8px; border-bottom: 1px solid var(--linha); color: var(--texto-2); } .tele-tabela tr:last-child td { border-bottom: 0; } .tele-tabela .forte { color: var(--texto); font-weight: 500; }
@media (max-width: 1100px) { .tele { grid-template-columns: minmax(0,1fr); } .tele-lado { grid-template-columns: repeat(auto-fit,minmax(min(280px,100%),1fr)); align-items: start; } }
@media (max-width: 760px) {
  .tele-proxima { min-height: 0; padding: 26px 18px 18px; } .tele-proxima .botoes { width: 100%; } .tele-proxima button { height: 44px; flex: 1 1 auto; } .tele-proxima button.branco { flex-basis: 100%; }
  .tele-lista li.aberta { flex-wrap: wrap; gap: 8px 12px; padding: 12px 0; } .tele-lista .aberta .nome { flex-basis: 100%; } .tele-lista .acoes { margin-left: auto; }
  .tele-tabela .so-largo { display: none; }
}
`
