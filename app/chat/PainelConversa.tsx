'use client'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, ArrowLeft, Ban, Clock, Hand, Lock, MessageCircle, MoreHorizontal, PanelRight, Paperclip, Smile, Sparkles, StickyNote, UserRoundCog } from '@/components/icones'
import { Avatar, Badge, Button, IconButton } from '@/components/ui'
import type { ChatApi } from './useChat'
import type { Conversa, Mensagem } from './tipos'
import { CANAIS, autorDe, canalDe, ehNota, ehSistema, foraDaJanela24h, hora, md, nomeDe, telefoneLegivel } from './tipos'
import { AvatarConversa, CanalContorno, ItemMenu, MenuConversa, Popover } from './pecas'
import { nomesParaTransferir } from './FichaContato'
import { comDemo, ehDemo } from '@/lib/demo'
import { ehAtendente } from '@/lib/sessao'

const EMOJIS = ['😊', '🙂', '😉', '👍', '🙏', '👏', '❤️', '😅', '😂', '🤝', '✅', '📅', '⏰', '📍', '💊', '🩺', '📄', '📞', '🎉', '😔', '🤒', '💬', '👋', '⭐']

export function PainelConversa({ api, c, onVoltar, onDados }: {
  api: ChatApi
  c: Conversa
  onVoltar?: () => void
  /** Abre os dados do paciente por cima da tela (quando a terceira coluna não cabe). */
  onDados?: () => void
}) {
  const [texto, setTexto] = useState('')
  const [modoNota, setModoNota] = useState(false)
  const [aberto, setAberto] = useState<null | 'transferir' | 'menu' | 'emoji'>(null)
  const [enviando, setEnviando] = useState(false)
  const [selResposta, setSelResposta] = useState(0)
  const rolagem = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => { setTexto(''); setModoNota(false); setAberto(null) }, [c.id])
  useEffect(() => { const el = rolagem.current; if (el) el.scrollTop = el.scrollHeight }, [api.mensagens.length, c.id])
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 140) + 'px'
  }, [texto])

  // "/atalho" mostra as respostas rápidas
  const termoAtalho = !modoNota && texto.startsWith('/') && !texto.includes(' ') ? texto.slice(1).toLowerCase() : null
  const sugestoes = useMemo(() => termoAtalho === null ? [] :
    api.respostas.filter(r => r.atalho.includes(termoAtalho) || r.texto.toLowerCase().includes(termoAtalho)).slice(0, 6),
  [termoAtalho, api.respostas])
  useEffect(() => setSelResposta(0), [termoAtalho])

  const usarResposta = (t: string) => { setTexto(t); setTimeout(() => inputRef.current?.focus(), 0) }

  const enviar = async () => {
    if (!texto.trim() || enviando) return
    setEnviando(true)
    const t = texto
    setTexto('')
    if (modoNota) await api.anotar(t)
    else await api.enviar(t)
    setEnviando(false)
    inputRef.current?.focus()
  }

  const canal = canalDe(c)
  const nomeCanal = CANAIS.find(x => x.id === canal)!.label
  const primeiro = nomeDe(c).split(' ')[0]
  const humano = c.modo === 'humano'
  const situacao = !humano ? 'Sofia respondendo' : c.atendente_nome === api.nomeUsuario ? 'com você' : c.atendente_nome ? `com ${c.atendente_nome}` : 'esperando atendente'
  const tarde = !c.bloqueada && foraDaJanela24h(api.mensagens)
  const alternar = (x: typeof aberto) => setAberto(aberto === x ? null : x)

  // Agrupa mensagens por dia
  const grupos = useMemo(() => {
    const g: { dia: string; itens: Mensagem[] }[] = []
    api.mensagens.forEach(m => {
      const d = new Date(m.criado_em)
      const hoje = new Date(); const ontem = new Date(); ontem.setDate(hoje.getDate() - 1)
      const dia = d.toDateString() === hoje.toDateString() ? 'Hoje' : d.toDateString() === ontem.toDateString() ? 'Ontem'
        : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: d.getFullYear() !== hoje.getFullYear() ? 'numeric' : undefined })
      if (!g.length || g[g.length - 1].dia !== dia) g.push({ dia, itens: [] })
      g[g.length - 1].itens.push(m)
    })
    return g
  }, [api.mensagens])

  return (
    <section className="msg-cartao msg-conversa" aria-label={`Conversa com ${nomeDe(c)}`}>
      <header>
        {onVoltar && <IconButton icon={ArrowLeft} size={40} title="Voltar para as conversas" onClick={onVoltar} />}
        <AvatarConversa c={c} size={38} />
        <div className="quem">
          <h2>{nomeDe(c)}</h2>
          <span>{canal === 'whatsapp' ? telefoneLegivel(c.telefone) : nomeCanal}, {situacao}</span>
        </div>
        {c.bloqueada && <Badge tone="danger" dot>Bloqueado</Badge>}
        {humano
          ? <Button variant="secondary" icon={Sparkles} onClick={() => api.devolverIA(c)} aria-label="Devolver para a Sofia"><span className="longo">Devolver para a Sofia</span></Button>
          : <Button variant="secondary" icon={Hand} onClick={() => api.assumir(c)} title="A Sofia para de responder e a conversa fica com você" aria-label="Assumir conversa"><span className="longo">Assumir conversa</span></Button>}
        <span className="transferir" style={{ position: 'relative' }}>
          <IconButton icon={UserRoundCog} title="Transferir a conversa" aria-expanded={aberto === 'transferir'} onClick={() => alternar('transferir')} />
          <Popover aberto={aberto === 'transferir'} onFechar={() => setAberto(null)} style={{ top: 'calc(100% + 6px)', right: 0, width: 250, maxHeight: 320, overflowY: 'auto' }}>
            <div style={{ fontSize: 12.5, color: 'var(--texto-3)', padding: '4px 10px 6px' }}>Transferir para</div>
            {nomesParaTransferir(api).map(nome => (
              <ItemMenu key={nome} ativo={c.atendente_nome === nome} onClick={() => { setAberto(null); api.transferir(c, nome) }}
                label={<span style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}><Avatar nome={nome} size={24} />{nome}{nome === api.nomeUsuario ? ' (você)' : ''}</span>} />
            ))}
            {c.atendente_nome && <ItemMenu label="Deixar sem atendente" onClick={() => { setAberto(null); api.transferir(c, null) }} />}
          </Popover>
        </span>
        {onDados && <IconButton icon={PanelRight} title="Dados do paciente" onClick={onDados} />}
        <span style={{ position: 'relative' }}>
          <IconButton icon={MoreHorizontal} title="Mais opções" aria-expanded={aberto === 'menu'} onClick={() => alternar('menu')} />
          <Popover aberto={aberto === 'menu'} onFechar={() => setAberto(null)} style={{ top: 'calc(100% + 6px)', right: 0, width: 250 }}>
            <MenuConversa c={c} api={api} onFechar={() => setAberto(null)} comDados={!!onDados} onDados={onDados} />
          </Popover>
        </span>
      </header>

      <div className="mensagens" ref={rolagem} role="log" aria-label="Mensagens" tabIndex={0}>
        {grupos.length === 0 && <p className="msg-vazia">Nenhuma mensagem nesta conversa ainda.</p>}
        {grupos.map(g => (
          <Fragment key={g.dia}>
            <div className="evento">{g.dia}</div>
            {g.itens.map((m, i) => <Bolha key={m.id} m={m} proxima={g.itens[i + 1]} eu={api.nomeUsuario} />)}
          </Fragment>
        ))}
      </div>

      <footer>
        {sugestoes.length > 0 && (
          <div className="sugestoes" role="listbox" aria-label="Respostas rápidas">
            <div>Respostas rápidas. Use as setas e Enter</div>
            {sugestoes.map((r, i) => (
              <button key={r.id} type="button" role="option" aria-selected={i === selResposta} onMouseDown={e => { e.preventDefault(); usarResposta(r.texto) }}><b>/{r.atalho}</b><span>{r.texto}</span></button>
            ))}
          </div>
        )}
        {c.bloqueada ? (
          <div className="aviso"><Ban size={16} aria-hidden />Contato bloqueado. Para escrever, desbloqueie nas opções da conversa.</div>
        ) : (
          <>
            {tarde && !modoNota && <div className="aviso"><Clock size={16} aria-hidden />{primeiro} não escreve há mais de 24 horas. O {nomeCanal} pode não entregar a sua mensagem.</div>}
            <div className="escrever" data-nota={modoNota || undefined}>
              <textarea ref={inputRef} rows={1} value={texto} onChange={e => setTexto(e.target.value)} aria-label={modoNota ? 'Nota para a equipe' : `Mensagem para ${primeiro}`}
                onKeyDown={e => {
                  if (sugestoes.length) {
                    if (e.key === 'ArrowDown') { e.preventDefault(); setSelResposta(i => (i + 1) % sugestoes.length); return }
                    if (e.key === 'ArrowUp') { e.preventDefault(); setSelResposta(i => (i - 1 + sugestoes.length) % sugestoes.length); return }
                    if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); usarResposta(sugestoes[selResposta].texto); return }
                  }
                  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar() }
                }}
                placeholder={modoNota ? 'Nota só para a equipe' : `Escreva para ${primeiro}`} />
              <div className="acoes">
                <IconButton icon={Paperclip} title="Anexar arquivo" onClick={() => api.avisar('Ainda não dá para enviar arquivos por aqui.', 'info')} />
                <span style={{ position: 'relative' }}>
                  <IconButton icon={Smile} title="Emojis" aria-expanded={aberto === 'emoji'} onClick={() => alternar('emoji')} />
                  <Popover aberto={aberto === 'emoji'} onFechar={() => setAberto(null)} style={{ bottom: 'calc(100% + 8px)', left: -34, width: 268, display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 2, padding: 8 }}>
                    {EMOJIS.map(e => <button key={e} type="button" onClick={() => { setTexto(t => t + e); inputRef.current?.focus() }} style={{ fontSize: 20, border: 'none', background: 'none', cursor: 'pointer', borderRadius: 8, padding: 4 }}>{e}</button>)}
                  </Popover>
                </span>
                <button type="button" className="nota" aria-pressed={modoNota} onClick={() => { setModoNota(!modoNota); inputRef.current?.focus() }} title="A nota fica só para a equipe. O paciente não recebe"><StickyNote size={16} aria-hidden />Nota</button>
                <span className="dica">Digite / para usar uma resposta rápida</span>
                <Button onClick={enviar} disabled={!texto.trim() || enviando}>{modoNota ? 'Salvar nota' : 'Enviar'}</Button>
              </div>
            </div>
          </>
        )}
      </footer>
    </section>
  )
}

function Bolha({ m, proxima, eu }: { m: Mensagem; proxima?: Mensagem; eu: string }) {
  if (ehSistema(m)) return <div className="evento">{m.conteudo} às {hora(m.criado_em)}</div>
  const nota = ehNota(m)
  const enviada = m.tipo === 'enviada'
  const autor = nota ? `Nota de ${m.metadata?.remetente === eu ? 'você' : m.metadata?.remetente || 'alguém da equipe'}` : autorDe(m, eu)
  const falhou = !!m.metadata?.falhou
  // A legenda (quem e quando) aparece no fim de cada sequência da mesma pessoa
  const continua = !!proxima && !ehSistema(proxima) && proxima.tipo === m.tipo && ehNota(proxima) === nota && !falhou
    && (nota ? proxima.metadata?.remetente === m.metadata?.remetente : autorDe(proxima, eu) === autor)
    && new Date(proxima.criado_em).getTime() - new Date(m.criado_em).getTime() < 5 * 60e3
  return (
    <div className="bolha" data-enviada={enviada || undefined} data-nota={nota || undefined} data-continua={continua || undefined}>
      <div className="corpo" title={hora(m.criado_em)}>
        <div dangerouslySetInnerHTML={{ __html: md(m.conteudo) }} />
        {Array.isArray(m.metadata?.botoes) && m.metadata.botoes.length > 0 && <div className="opcoes-enviadas">{m.metadata.botoes.map((b: string) => <span key={b}>{b}</span>)}</div>}
      </div>
      {!continua && <div className="legenda">{nota && <Lock size={12} aria-hidden />}{autor ? `${autor}, ` : ''}{hora(m.criado_em)}</div>}
      {falhou && <div className="falhou"><AlertCircle size={14} aria-hidden />Não entregue{m.metadata?.erro ? `. ${String(m.metadata.erro).split(' — ').join('. ')}` : ''}</div>}
    </div>
  )
}

type StatusCanal = { canal: 'whatsapp' | 'instagram' | 'messenger'; contas: string[]; erro: boolean }

/** Canais da clínica (o que está conectado). null = carregando ou sem acesso. */
function useStatusCanais(): StatusCanal[] | null {
  const [st, setSt] = useState<StatusCanal[] | null>(null)
  useEffect(() => {
    const montar = (lista: { canal: string; nome: string | null; status: string }[]) =>
      (['whatsapp', 'instagram', 'messenger'] as const).map(canal => {
        const doCanal = lista.filter(c => c.canal === canal)
        return { canal, contas: doCanal.map(c => c.nome || '').filter(Boolean), erro: doCanal.some(c => c.status === 'erro') }
      })
    if (ehDemo()) {
      setSt(montar([{ canal: 'whatsapp', nome: '+55 11 90000-0000', status: 'ativo' }, { canal: 'instagram', nome: '@clinicabemviver', status: 'ativo' }]))
      return
    }
    fetch('/api/canais').then(r => r.ok ? r.json() : null).then(j => { if (j?.canais) setSt(montar(j.canais)) }).catch(() => {})
  }, [])
  return st
}

/** Nenhuma conversa aberta: convida a escolher uma e mostra quais canais estão ligados. */
export function ChatVazio({ nome }: { nome: string }) {
  const status = useStatusCanais()
  const [soChat, setSoChat] = useState(false)
  const [ajustes, setAjustes] = useState('/minha-clinica?aba=canais')
  useEffect(() => { setSoChat(ehAtendente()); setAjustes(comDemo('/minha-clinica?aba=canais')) }, [])
  const conectado = !!status?.some(s => s.contas.length || s.erro)
  return (
    <section className="msg-cartao msg-inicio">
      <div>
        <MessageCircle size={26} strokeWidth={1.6} color="var(--icone)" aria-hidden />
        <h2>{conectado || !status ? 'Escolha uma conversa' : `Conecte os canais ${nome ? `da ${nome}` : 'da clínica'}`}</h2>
        <p>{conectado || !status ? 'A Sofia responde sozinha. Quando precisar, assuma a conversa ou passe para alguém da equipe.' : 'WhatsApp, Instagram e Messenger chegam todos aqui. A Sofia responde e chama você quando precisa.'}</p>
        {status && (
          <ul>
            {status.map(s => (
              <li key={s.canal}>
                <CanalContorno canal={s.canal} size={18} />
                <span><b>{CANAIS.find(k => k.id === s.canal)!.label}</b>{s.contas.length > 0 && <span>{s.contas.join(', ')}</span>}</span>
                {s.erro ? <Badge tone="danger" dot>Parou de funcionar</Badge> : <Badge tone={s.contas.length ? 'success' : 'neutral'} dot>{s.contas.length ? 'Conectado' : 'Desligado'}</Badge>}
              </li>
            ))}
          </ul>
        )}
        {!soChat && <a href={ajustes}>{conectado ? 'Gerenciar canais' : 'Conectar canais'}</a>}
      </div>
    </section>
  )
}
