'use client'
/**
 * Mensagens: WhatsApp, Instagram e Messenger num lugar só.
 * Três colunas (lista, conversa e dados do paciente); sem espaço, os dados abrem por cima e, no celular, uma coluna por vez.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Columns3, MessagesSquare, Pencil, Plus, Trash2, Users, Zap } from '@/components/icones'
import { usePageHeader } from '@/components/shell/header-context'
import { AcoesDoCabecalho, Button, Card, Drawer, EmptyState, Field, IconButton, Input, Modal, Textarea } from '@/components/ui'
import { useChat } from './useChat'
import type { Canal } from './tipos'
import { canalDe, nomeDe, silenciada } from './tipos'
import { BuscaEFiltros, ListaConversas, SEM_ATENDENTE, type EstadoFiltros, type FiltroLista } from './ListaConversas'
import { PainelConversa, ChatVazio } from './PainelConversa'
import { FichaContato } from './FichaContato'
import { Kanban } from './Kanban'

type Visao = 'conversas' | 'kanban'

export default function ChatPage() {
  const api = useChat()
  const [visao, setVisao] = useState<Visao>('conversas')
  const [canal, setCanal] = useState<'todos' | Canal>('todos')
  const [atendente, setAtendente] = useState<string>('todos')
  const [filtro, setFiltro] = useState<FiltroLista>('todas')
  const [busca, setBusca] = useState('')
  const [modal, setModal] = useState<null | 'respostas' | 'nova'>(null)
  const [dados, setDados] = useState(false)
  const [largura, setLargura] = useState(1440)
  const mobile = largura < 900, tresColunas = largura >= 1320

  useEffect(() => {
    const f = () => setLargura(window.innerWidth)
    f(); window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])

  // Lembra a visão escolhida
  useEffect(() => { try { const v = localStorage.getItem('c360-chat-visao'); if (v === 'kanban') setVisao('kanban') } catch {} }, [])
  const trocarVisao = (v: Visao) => { setVisao(v); try { localStorage.setItem('c360-chat-visao', v) } catch {} }

  usePageHeader('Mensagens', 'A Sofia responde e chama você quando precisa')

  // Som quando chega mensagem nova (ignora conversas silenciadas)
  const naoLidasRef = useRef<number | null>(null)
  const tituloRef = useRef<string | null>(null)
  useEffect(() => {
    const total = api.conversas.filter(c => !silenciada(c) && !c.arquivada).reduce((s, c) => s + c.naoLidas, 0)
    if (naoLidasRef.current !== null && total > naoLidasRef.current) bip()
    naoLidasRef.current = total
    if (tituloRef.current === null) tituloRef.current = document.title
    document.title = total > 0 ? `(${total}) Mensagens, Clinical 360` : tituloRef.current
  }, [api.conversas])
  useEffect(() => () => { if (tituloRef.current !== null) document.title = tituloRef.current }, [])

  // A gaveta de dados é da conversa que estava aberta
  useEffect(() => { setDados(false) }, [api.ativaId, tresColunas])

  // Filtros comuns (canal, atendente, busca) + filtro da lista
  const base = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return api.conversas.filter(c => {
      if (canal !== 'todos' && canalDe(c) !== canal) return false
      if (atendente === SEM_ATENDENTE && (c.modo !== 'humano' || c.atendente_nome)) return false
      if (atendente !== 'todos' && atendente !== SEM_ATENDENTE && c.atendente_nome !== atendente) return false
      if (q && !(nomeDe(c).toLowerCase().includes(q) || c.telefone.includes(q.replace(/\D/g, '') || '§') || (c.ultima?.conteudo || '').toLowerCase().includes(q))) return false
      return true
    })
  }, [api.conversas, canal, atendente, busca])

  const passa = (f: FiltroLista, c: typeof base[number]) => {
    if (f === 'arquivadas') return !!c.arquivada
    if (c.arquivada) return false
    if (f === 'naoLidas') return c.naoLidas > 0
    if (f === 'minhas') return c.modo === 'humano' && c.atendente_nome === api.nomeUsuario
    if (f === 'semAtendente') return c.modo === 'humano' && !c.atendente_nome
    if (f === 'ia') return c.modo !== 'humano'
    return true
  }
  const contagem = useMemo(() => {
    const out = {} as Record<FiltroLista, number>
    ;(['todas', 'naoLidas', 'minhas', 'semAtendente', 'ia', 'arquivadas'] as FiltroLista[]).forEach(f => {
      out[f] = f === 'naoLidas' ? base.filter(c => passa(f, c)).reduce((s, c) => s + (c.naoLidas > 0 ? 1 : 0), 0) : base.filter(c => passa(f, c)).length
    })
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, api.nomeUsuario])
  const lista = useMemo(() => base.filter(c => passa(filtro, c)).sort((a, b) =>
    (Number(!!b.fixada) - Number(!!a.fixada)) || (new Date(b.ultima?.criado_em || b.ultimo_contato).getTime() - new Date(a.ultima?.criado_em || a.ultimo_contato).getTime()),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [base, filtro, api.nomeUsuario])
  const doKanban = useMemo(() => base.filter(c => !c.arquivada), [base])

  const nomesAtendentes = useMemo(() => Array.from(new Set([
    api.nomeUsuario,
    ...api.atendentes.filter((a: any) => a.ativo !== false).map((a: any) => a.nome),
    ...api.conversas.map(c => c.atendente_nome).filter(Boolean) as string[],
  ].filter(Boolean))), [api.nomeUsuario, api.atendentes, api.conversas])
  const f: EstadoFiltros = { busca, setBusca, filtro, setFiltro, canal, setCanal, atendente, setAtendente, nomes: nomesAtendentes, eu: api.nomeUsuario, contagem }

  if (!api.carregando && !api.medico) {
    return (
      <div className="c360-pagina">
        <Card><EmptyState icon={Users} titulo="Nenhum médico ativo na clínica" descricao="As mensagens chegam na caixa de um médico. Cadastre um médico em Equipe para começar." /></Card>
      </div>
    )
  }

  return (
    <div className="msg">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <AcoesDoCabecalho>
        <Button variant="secondary" icon={visao === 'kanban' ? MessagesSquare : Columns3} onClick={() => trocarVisao(visao === 'kanban' ? 'conversas' : 'kanban')} aria-label={visao === 'kanban' ? 'Ver conversas' : 'Ver quadro'} title={visao === 'kanban' ? 'Ver conversas' : 'Ver quadro'}>{largura >= 1200 && (visao === 'kanban' ? 'Conversas' : 'Quadro')}</Button>
        <Button variant="secondary" icon={Zap} onClick={() => setModal('respostas')} aria-label="Respostas rápidas" title="Respostas rápidas">{largura >= 1200 && 'Respostas rápidas'}</Button>
        <Button icon={Plus} onClick={() => setModal('nova')} aria-label="Nova mensagem">{!mobile && 'Nova mensagem'}</Button>
      </AcoesDoCabecalho>

      {visao === 'kanban' ? (
        <>
          <div className="msg-barra"><BuscaEFiltros f={f} soCanal /></div>
          <Kanban api={api} conversas={doKanban} onAbrir={id => { trocarVisao('conversas'); api.abrir(id) }} />
        </>
      ) : (
        <div className="msg-colunas" data-ficha={(tresColunas && !!api.ativa) || undefined}>
          {(!mobile || !api.ativa) && <ListaConversas api={api} conversas={lista} f={f} />}
          {(!mobile || api.ativa) && (api.ativa
            ? <PainelConversa api={api} c={api.ativa} onVoltar={mobile ? () => api.abrir(null) : undefined} onDados={tresColunas ? undefined : () => setDados(true)} />
            : <ChatVazio nome={api.clinicaNome} />)}
          {tresColunas && api.ativa && (
            <aside className="msg-cartao msg-lado" aria-label="Dados do paciente"><h2>{api.ativa.paciente_id ? 'Paciente' : 'Contato'}</h2><FichaContato c={api.ativa} api={api} /></aside>
          )}
        </div>
      )}

      {dados && api.ativa && !tresColunas && <Drawer titulo={nomeDe(api.ativa)} onClose={() => setDados(false)} largura={360}><FichaContato c={api.ativa} api={api} /></Drawer>}
      {modal === 'respostas' && <ModalRespostas api={api} onFechar={() => setModal(null)} />}
      {modal === 'nova' && <ModalNovaConversa onFechar={() => setModal(null)} onCriar={async (tel, nome, texto) => { await api.novaConversa(tel, nome, texto); setModal(null); trocarVisao('conversas') }} />}
    </div>
  )
}

function ModalRespostas({ api, onFechar }: { api: ReturnType<typeof useChat>; onFechar: () => void }) {
  const [editando, setEditando] = useState<{ id?: string; atalho: string; texto: string } | null>(null)
  if (editando) return (
    <Modal titulo={editando.id ? 'Editar resposta rápida' : 'Nova resposta rápida'} onClose={onFechar} largura={520}
      rodape={<>
        <Button variant="secondary" onClick={() => setEditando(null)}>Voltar</Button>
        <Button disabled={!editando.atalho.trim() || !editando.texto.trim()} onClick={async () => { await api.salvarResposta(editando.atalho, editando.texto.trim(), editando.id); setEditando(null) }}>Salvar</Button>
      </>}>
      <div style={{ display: 'grid', gap: 14 }}>
        <Field label="Atalho" hint="Uma palavra curta. Exemplo: horarios"><Input aria-label="Atalho" value={editando.atalho} onChange={e => setEditando({ ...editando, atalho: e.target.value })} placeholder="horarios" autoFocus /></Field>
        <Field label="Mensagem"><Textarea aria-label="Mensagem" rows={5} value={editando.texto} onChange={e => setEditando({ ...editando, texto: e.target.value })} placeholder="Atendemos de segunda a sexta, das 8h às 18h." /></Field>
      </div>
    </Modal>
  )
  return (
    <Modal titulo="Respostas rápidas" onClose={onFechar} largura={560}
      rodape={<Button icon={Plus} onClick={() => setEditando({ atalho: '', texto: '' })}>Nova resposta</Button>}>
      <p className="msg-nota">Na conversa, digite / e o atalho para usar o texto pronto. Exemplo: /horarios.</p>
      {api.respostas.length === 0 ? <p className="msg-nota">Nenhuma resposta cadastrada ainda.</p> : (
        <ul className="msg-respostas">
          {api.respostas.map(r => (
            <li key={r.id}>
              <span><b>/{r.atalho}</b><span>{r.texto}</span></span>
              <IconButton icon={Pencil} size={32} title={`Editar /${r.atalho}`} onClick={() => setEditando({ id: r.id, atalho: r.atalho, texto: r.texto })} />
              <IconButton icon={Trash2} size={32} tone="danger" title={`Apagar /${r.atalho}`} onClick={() => api.removerResposta(r.id)} />
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}

function ModalNovaConversa({ onFechar, onCriar }: { onFechar: () => void; onCriar: (tel: string, nome: string, texto: string) => Promise<void> }) {
  const [tel, setTel] = useState('')
  const [nome, setNome] = useState('')
  const [texto, setTexto] = useState('')
  const [salvando, setSalvando] = useState(false)
  const digitos = tel.replace(/\D/g, '')
  const valido = digitos.length >= 12 // DDI + DDD + número
  return (
    <Modal titulo="Nova mensagem no WhatsApp" onClose={onFechar} largura={460}
      rodape={<>
        <Button variant="secondary" onClick={onFechar}>Cancelar</Button>
        <Button disabled={!valido || salvando} onClick={async () => { setSalvando(true); await onCriar(digitos, nome.trim(), texto); setSalvando(false) }}>{salvando ? 'Enviando' : texto.trim() ? 'Enviar' : 'Criar conversa'}</Button>
      </>}>
      <div style={{ display: 'grid', gap: 14 }}>
        <Field label="Telefone com DDI e DDD" hint={tel && !valido ? 'Ex.: 55 11 91234-5678' : undefined}><Input aria-label="Telefone com DDI e DDD" value={tel} onChange={e => setTel(e.target.value)} placeholder="55 11 91234-5678" autoFocus inputMode="tel" /></Field>
        <Field label="Nome do contato (opcional)"><Input aria-label="Nome do contato" value={nome} onChange={e => setNome(e.target.value)} placeholder="Maria Souza" /></Field>
        <Field label="Primeira mensagem (opcional)" hint="Se a pessoa não escreveu nas últimas 24 horas, o WhatsApp pode não entregar."><Textarea aria-label="Primeira mensagem" rows={3} value={texto} onChange={e => setTexto(e.target.value)} placeholder="Olá, aqui é da clínica." /></Field>
      </div>
    </Modal>
  )
}

function bip() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = 'sine'; o.frequency.value = 880
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25)
    o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.26)
  } catch {}
}

const CSS = `
.msg { display: flex; flex-direction: column; gap: 16px; height: 100%; min-height: 0; box-sizing: border-box; padding: 20px 20px 20px 24px; }
.msg-colunas { flex: 1; min-height: 0; display: grid; grid-template-columns: 312px minmax(0,1fr); grid-template-rows: minmax(0,1fr); gap: 16px; }
.msg-colunas[data-ficha] { grid-template-columns: 300px minmax(0,1fr) 272px; }
.msg-cartao { display: flex; flex-direction: column; min-width: 0; min-height: 0; box-sizing: border-box; background: #fff; border: 1px solid var(--linha); border-radius: 16px; }
.msg-vazia, .msg-nota { margin: 0; font-size: 13.5px; line-height: 1.5; color: var(--texto-2); } .msg-vazia { padding: 24px 12px; text-align: center; } .msg-nota { margin-bottom: 14px; }
.msg-barra { max-width: 420px; }
.msg-filtros { display: grid; grid-template-columns: minmax(0,1fr); gap: 10px; padding: 12px; } .msg-filtros .c360-abas > button { padding-inline: 6px !important; }
.msg-busca { display: grid; gap: 8px; } .msg-busca .linha { display: flex; gap: 8px; } .msg-busca .ativos { display: flex; flex-wrap: wrap; gap: 6px; } .msg-busca .ativos span { margin-left: 6px; }
.msg-itens { flex: 1; min-height: 0; overflow-y: auto; padding: 0 8px 8px; }
.msg-item { position: relative; border-radius: 12px; } .msg-item:hover { background: var(--passar); } .msg-item[data-ativa] { background: var(--selecao); }
.msg-item .abrir { display: flex; align-items: flex-start; gap: 13px; width: 100%; padding: 11px 10px; border: 0; border-radius: 12px; background: none; font: inherit; color: var(--texto); text-align: left; cursor: pointer; } .msg-item .abrir:focus-visible { outline-offset: -2px; }
.msg-item .texto { flex: 1; min-width: 0; display: grid; gap: 1px; } .msg-item .topo, .msg-item .previa { display: flex; align-items: center; gap: 6px; min-width: 0; }
.msg-item b { flex: 1; min-width: 0; font-size: 13.5px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .msg-item b[data-nova] { font-weight: 600; }
.msg-item time { font-size: 12.5px; color: var(--texto-3); font-variant-numeric: tabular-nums; }
.msg-item .previa { font-size: 13px; color: var(--texto-3); } .msg-item .previa > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.msg-item .previa i { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--azul); } .msg-item .previa i[data-mudo] { background: var(--neutro-ponto); }
.msg .opcoes { position: absolute; top: 8px; right: 8px; display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 1px solid var(--linha); border-radius: 8px; background: #fff; color: var(--texto-2); cursor: pointer; opacity: 0; }
.msg-item:hover .opcoes, .msg-item[data-menu] .opcoes, .msg-quadro article:hover .opcoes, .msg .opcoes:focus-visible, .msg .opcoes[aria-expanded=true] { opacity: 1; }
.msg-conversa > header { position: relative; z-index: 2; display: flex; align-items: center; gap: 8px; padding: 14px 14px 14px 20px; border-bottom: 1px solid var(--linha); }
.msg-conversa .quem { flex: 1; min-width: 0; margin-left: 8px; } .msg-conversa .quem > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.msg-conversa h2 { margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -.011em; } .msg-conversa .quem span { display: block; font-size: 13px; color: var(--texto-3); }
.msg-conversa .mensagens { flex: 1; min-height: 0; overflow-y: auto; padding: 12px 20px 16px; } .msg-conversa .mensagens:focus-visible { outline-offset: -3px; }
.msg-conversa .evento { margin: 14px 0; text-align: center; font-size: 13px; color: var(--texto-3); }
.bolha { display: flex; flex-direction: column; align-items: flex-start; margin-bottom: 14px; } .bolha[data-continua] { margin-bottom: 3px; } .bolha[data-enviada] { align-items: flex-end; }
.bolha .corpo { max-width: min(78%, 520px); box-sizing: border-box; padding: 9px 14px; border-radius: 14px; background: #F0F2F5; font-size: 13.5px; line-height: 1.5; overflow-wrap: anywhere; } .bolha[data-enviada] .corpo { background: var(--selecao); }
.bolha[data-nota] .corpo { background: #fff; border: 1px dashed var(--texto-3); } .bolha strong { font-weight: 600; }
.bolha .legenda { display: flex; align-items: center; gap: 5px; margin-top: 4px; padding: 0 4px; font-size: 12.5px; color: var(--texto-3); } .bolha .falhou { display: flex; align-items: flex-start; gap: 6px; max-width: min(78%, 520px); margin-top: 2px; padding: 0 4px; font-size: 13px; color: var(--erro); } .bolha .falhou svg { flex: none; margin-top: 2px; }
.opcoes-enviadas { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; } .opcoes-enviadas span { padding: 4px 10px; border: 1px solid #C9D7F6; border-radius: 8px; background: #fff; font-size: 13px; color: var(--azul-texto); }
.msg-conversa > footer { position: relative; padding: 0 16px 16px; } .msg-conversa .aviso { display: flex; align-items: flex-start; gap: 8px; margin-bottom: 10px; padding: 9px 12px; border-radius: 10px; background: var(--apagado); font-size: 13px; line-height: 1.45; color: var(--texto-2); } .msg-conversa .aviso svg { flex: none; margin-top: 1px; }
.escrever { border: 1px solid var(--contorno); border-radius: 14px; background: #fff; } .escrever:focus-within { border-color: var(--azul); box-shadow: 0 0 0 3px var(--azul-suave); } .escrever[data-nota] { border-style: dashed; background: var(--apagado); }
.escrever textarea { display: block; width: 100%; box-sizing: border-box; min-height: 40px; max-height: 140px; padding: 11px 14px 4px; border: 0; outline: 0 !important; box-shadow: none !important; background: none; resize: none; font: inherit; font-size: 13.5px; line-height: 1.5; color: var(--texto); } .escrever textarea::placeholder { color: var(--texto-3); }
.escrever .acoes { display: flex; align-items: center; gap: 2px; padding: 4px 8px 8px; } .escrever .dica { flex: 1; min-width: 0; padding: 0 8px; overflow: hidden; font-size: 12.5px; color: var(--texto-3); text-align: right; text-overflow: ellipsis; white-space: nowrap; }
.escrever .nota { display: flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px; border: 0; border-radius: 10px; background: none; font: inherit; font-size: 13px; font-weight: 500; color: var(--texto-2); cursor: pointer; } .escrever .nota:hover { background: var(--apagado); } .escrever .nota[aria-pressed=true] { background: #fff; color: var(--texto); box-shadow: 0 0 0 1px var(--contorno); }
.sugestoes { position: absolute; left: 16px; right: 16px; bottom: calc(100% + 6px); z-index: 20; padding: 6px; border: 1px solid var(--linha); border-radius: 12px; background: #fff; box-shadow: 0 12px 32px rgba(20,30,50,.12); } .sugestoes > div { padding: 4px 10px 6px; font-size: 12.5px; color: var(--texto-3); }
.sugestoes button { display: flex; gap: 10px; width: 100%; padding: 8px 10px; border: 0; border-radius: 10px; background: none; font: inherit; font-size: 13px; color: var(--texto); text-align: left; cursor: pointer; } .sugestoes button[aria-selected=true], .sugestoes button:hover { background: var(--azul-suave); } .sugestoes b { font-weight: 500; color: var(--azul-texto); } .sugestoes button span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.msg-lado { padding: 18px 20px; overflow-y: auto; } .msg-lado h2 { margin: 0 0 14px; font-size: 15px; font-weight: 600; letter-spacing: -.011em; }
.msg-ficha { display: grid; grid-template-columns: minmax(0,1fr); gap: 18px; } .msg-ficha dl { display: grid; gap: 10px; margin: 0; } .msg-ficha dl > div { display: flex; justify-content: space-between; gap: 14px; } .msg-ficha dt { flex: none; color: var(--texto-3); font-size: 13.5px; } .msg-ficha dd { min-width: 0; margin: 0; overflow: hidden; font-size: 13.5px; text-align: right; text-overflow: ellipsis; } .msg-ficha dd.alerta { color: var(--erro); font-weight: 500; }
.msg-ficha p { margin: 0; font-size: 13px; line-height: 1.5; color: var(--texto-2); } .msg-ficha h3 { margin: 0 0 8px; font-size: 13.5px; font-weight: 500; }
.msg-ficha ul { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; font-size: 13px; } .msg-ficha li > * { display: block; } .msg-ficha li span + span { color: var(--texto-3); } .msg-ficha .botoes { display: grid; gap: 8px; }
.msg-inicio { align-items: center; justify-content: center; padding: 24px; overflow-y: auto; } .msg-inicio > div { display: grid; justify-items: center; gap: 8px; width: 100%; max-width: 400px; text-align: center; } .msg-inicio h2 { margin: 4px 0 0; font-size: 17px; font-weight: 600; letter-spacing: -.02em; } .msg-inicio p { margin: 0; font-size: 13.5px; line-height: 1.5; color: var(--texto-2); }
.msg-inicio ul { width: 100%; margin: 14px 0 6px; padding: 0; list-style: none; text-align: left; } .msg-inicio li { display: flex; align-items: center; gap: 12px; min-height: 52px; border-top: 1px solid var(--linha); color: var(--icone); } .msg-inicio li > span:first-of-type { flex: 1; min-width: 0; } .msg-inicio b, .msg-inicio b + span { display: block; font-size: 13.5px; font-weight: 500; color: var(--texto); } .msg-inicio b + span { font-size: 13px; font-weight: 400; color: var(--texto-3); }
.msg-inicio a { font-size: 13px; font-weight: 500; color: var(--azul-texto); text-decoration: none; } .msg-inicio a:hover { text-decoration: underline; text-underline-offset: 3px; }
.msg-respostas { display: grid; margin: 0; padding: 0; list-style: none; } .msg-respostas li { display: flex; align-items: flex-start; gap: 4px; padding: 11px 0; border-top: 1px solid var(--linha); } .msg-respostas li > span { flex: 1; min-width: 0; font-size: 13.5px; line-height: 1.5; } .msg-respostas b, .msg-respostas b + span { display: block; } .msg-respostas b { font-weight: 500; } .msg-respostas b + span { color: var(--texto-2); white-space: pre-wrap; }
.msg-quadro { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(5, minmax(220px,1fr)); grid-template-rows: minmax(0,1fr); gap: 12px; overflow-x: auto; }
.msg-quadro section { display: flex; flex-direction: column; min-width: 0; min-height: 0; border: 1px solid transparent; border-radius: 16px; background: var(--apagado); } .msg-quadro section[data-alvo] { border-color: var(--azul); background: var(--azul-suave); }
.msg-quadro h2 { display: flex; align-items: center; gap: 9px; margin: 0; padding: 13px 14px 9px; font-size: 13.5px; font-weight: 500; } .msg-quadro h2 i { width: 7px; height: 7px; border-radius: 50%; } .msg-quadro h2 span { font-weight: 400; color: var(--texto-3); }
.msg-quadro .cartoes { flex: 1; min-height: 0; overflow-y: auto; display: grid; align-content: start; gap: 8px; padding: 0 8px 8px; } .msg-quadro p { margin: 0; padding: 4px 6px; font-size: 13px; color: var(--texto-3); }
.msg-quadro article { position: relative; min-width: 0; border: 1px solid var(--linha); border-radius: 12px; background: #fff; } .msg-quadro article .abrir { display: grid; gap: 10px; width: 100%; padding: 12px; border: 0; border-radius: 12px; background: none; font: inherit; color: var(--texto); text-align: left; cursor: grab; }
.msg-quadro .quem { display: flex; align-items: center; gap: 12px; min-width: 0; } .msg-quadro .quem > span:last-child { min-width: 0; } .msg-quadro .quem b { display: block; overflow: hidden; font-size: 13.5px; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; } .msg-quadro .quem b + span, .msg-quadro .pe { font-size: 12.5px; color: var(--texto-3); }
.msg-quadro .previa { display: -webkit-box; overflow: hidden; font-size: 13px; line-height: 1.45; color: var(--texto-2); -webkit-box-orient: vertical; -webkit-line-clamp: 2; } .msg-quadro .pe { display: flex; justify-content: space-between; gap: 8px; } .msg-quadro .novas { display: flex; align-items: center; gap: 6px; white-space: nowrap; color: var(--texto); } .msg-quadro .novas i { width: 6px; height: 6px; border-radius: 50%; background: var(--azul); }
@media (hover: none) { .msg .opcoes { opacity: 1; } .msg-item .topo time { margin-right: 34px; } }
@media (max-width: 1100px) { .escrever .dica { visibility: hidden; } }
@media (max-width: 899px) {
  .msg { padding: 12px; gap: 12px; } .msg-colunas { grid-template-columns: minmax(0,1fr); }
  .msg-conversa > header { gap: 2px; padding: 8px; } .msg-conversa header .longo, .msg-conversa header .transferir { display: none; } .msg-conversa .mensagens { padding: 8px 14px 12px; } .msg-conversa > footer { padding: 0 10px 10px; } .bolha .corpo { max-width: 86%; }
  .msg-conversa header button, .escrever button { min-width: 40px; min-height: 40px; } .escrever textarea { font-size: 16px; }
  .msg-quadro { grid-template-columns: repeat(5, 260px); }
}
`
