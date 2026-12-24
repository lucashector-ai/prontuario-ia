'use client'
/** Painel branco ao lado do vídeo: prontuário (gravação, sugestões da IA e transcrição), chat com arquivos e pessoas. */
import { useEffect, useRef } from 'react'
import { BotaoMemed } from '@/components/BotaoMemed'
import ConversaConsulta from '@/components/ia/ConversaConsulta'
import { Badge, Button, Icon, IconButton, SegmentedControl, Switch } from '@/components/ui'
import type { LucideIcon } from '@/components/icones'
import { Check, FileText, Lightbulb, Link2, Mic, MicOff, Paperclip, Send, Square, Target, TriangleAlert, X } from '@/components/icones'
import { baixarAnexo } from './Momentos'
import type { AbaPainel, Anexo, Insight, Mensagem } from './tipos'

export const INSIGHTS: Record<Insight['tipo'], { icon: LucideIcon; label: string; cor: string }> = {
  foco: { icon: Target, label: 'Foco', cor: 'var(--azul-texto)' },
  sugestao: { icon: Lightbulb, label: 'Sugestão', cor: 'var(--azul-texto)' },
  alerta: { icon: TriangleAlert, label: 'Alerta', cor: 'var(--erro)' },
}

export type PropsPainel = {
  medico: boolean; aba: AbaPainel | null; onAba: (a: AbaPainel) => void; onFechar: () => void
  gravando: boolean; onGravar: () => void; autorizado: boolean; erroGravacao: string | null
  sugestoesLigadas: boolean; onSugestoes: (v: boolean) => void; analisando: boolean; insights: Insight[]; listaIARef: React.RefObject<HTMLDivElement>
  transcricao: string; onMemed: () => void; memedPronto: boolean
  chat: Mensagem[]; anexos: Anexo[]; texto: string; onTexto: (v: string) => void; onEnviar: () => void; onArquivo: (f: File) => void; enviandoArquivo: boolean; fimRef: React.RefObject<HTMLDivElement>
  voce: string; outro: string; conectado: boolean; micOn: boolean; linkCopiado: boolean; onCopiarLink: () => void
}

export function PainelDaChamada(p: PropsPainel) {
  const raiz = useRef<HTMLElement>(null)
  const arquivo = useRef<HTMLInputElement>(null)
  // Abriu pelo botão: o foco entra no painel e, ao fechar, volta para o botão
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null
    raiz.current?.focus({ preventScroll: true })
    return () => antes?.focus?.({ preventScroll: true })
  }, [])

  const abas: { value: AbaPainel; label: string }[] = [
    ...(p.medico ? [{ value: 'ia' as const, label: 'Prontuário' }] : []), { value: 'chat', label: 'Chat' }, { value: 'pessoas', label: 'Pessoas' },
  ]
  // O chat guarda só a hora e o minuto: mensagens primeiro, arquivos depois, como sempre foi
  const itens = [...p.chat.map(m => ({ tipo: 'msg' as const, ...m })), ...p.anexos.map(({ tipo: mime, ...a }) => ({ tipo: 'arquivo' as const, mime, ...a }))]

  return (
    <aside ref={raiz} tabIndex={-1} className="sala-painel" aria-label={abas.find(a => a.value === p.aba)?.label} onKeyDown={e => { if (e.key === 'Escape') p.onFechar() }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="topo">
        <SegmentedControl<AbaPainel> options={abas} value={p.aba!} onChange={p.onAba} stretch style={{ flex: 1 }} />
        <IconButton icon={X} onClick={p.onFechar} aria-label="Fechar painel" />
      </div>

      {p.aba === 'ia' && p.medico && (
        <div className="corpo" ref={p.listaIARef}>
          <section>
            <div className="linha">
              <span style={{ flex: 1, minWidth: 0 }}>
                <b>{p.gravando ? 'Gravando a consulta' : 'Gravação parada'}</b>
                <small>{p.gravando ? 'O prontuário é escrito quando você encerrar.' : 'Sem gravação, o prontuário não é escrito sozinho.'}</small>
              </span>
              <Button variant="secondary" icon={p.gravando ? Square : Mic} onClick={p.onGravar}>{p.gravando ? 'Parar' : 'Gravar'}</Button>
            </div>
            <div style={{ marginTop: 10 }}>{p.autorizado ? <Badge tone="success" dot>Gravação autorizada pelo paciente</Badge> : <Badge tone="warning" dot>O paciente ainda não autorizou a gravação</Badge>}</div>
            {p.erroGravacao && <p className="erro" role="alert">{p.erroGravacao}</p>}
          </section>

          <section>
            <Switch checked={p.sugestoesLigadas} onChange={p.onSugestoes} label="Sugestões durante a consulta" descricao="A IA acompanha a conversa e sugere focos, perguntas e alertas." />
            {p.sugestoesLigadas && (
              <div className="insights" aria-live="polite">
                {!p.insights.length && <p className="vazio">{p.analisando ? 'Lendo a conversa.' : 'As sugestões aparecem aqui conforme a conversa anda.'}</p>}
                {p.insights.map((m, i) => { const c = INSIGHTS[m.tipo]; return (
                  <div key={i}><b style={{ color: c.cor }}><Icon icon={c.icon} size={16} />{c.label}<time>{m.hora}</time></b><span>{m.texto}</span></div>
                ) })}
              </div>
            )}
          </section>

          <section>
            <h2>Transcrição</h2>
            {p.transcricao ? <ConversaConsulta texto={p.transcricao} compacto />
              : <p className="vazio">{p.gravando ? 'A conversa aparece aqui quando o texto ao vivo está ligado. Sem ele, o texto fica pronto ao encerrar.' : 'Comece a gravar para ter o texto da conversa.'}</p>}
          </section>

          <div><BotaoMemed onClick={p.onMemed} disabled={!p.memedPronto} disabledReason="A sala não está ligada a um paciente" /></div>
          <p className="vazio">A IA só escreve o rascunho. Nada vale antes de você revisar e assinar.</p>
        </div>
      )}

      {p.aba === 'chat' && (
        <>
          <div className="corpo" role="log" aria-label="Mensagens">
            <p className="vazio" style={{ textAlign: 'center' }}>{itens.length ? 'As mensagens ficam visíveis só durante a chamada.' : 'Nenhuma mensagem ainda.'}</p>
            {itens.map((m, i) => {
              const meu = m.de === 'Voce'
              return (
                <div key={m.tipo + i} className={`msg${meu ? ' meu' : ''}`}>
                  <small>{meu ? 'Você' : m.de === 'Medico' ? 'Médico' : m.de}, {m.hora}</small>
                  {m.tipo === 'msg' ? <div className="balao">{m.msg}</div> : (
                    <button type="button" className="balao arquivo" onClick={() => baixarAnexo(m)}>
                      {m.mime?.startsWith('image/') && <img src={m.url} alt="" />}
                      <span><Icon icon={FileText} size={17} /><span className="nome">{m.nome}</span>Baixar</span>
                    </button>
                  )}
                </div>
              )
            })}
            <div ref={p.fimRef} />
          </div>
          <form className="escrever" onSubmit={e => { e.preventDefault(); p.onEnviar() }}>
            <input ref={arquivo} type="file" accept="image/*,.pdf" hidden onChange={e => { const f = e.target.files?.[0]; if (f) p.onArquivo(f); e.target.value = '' }} />
            <div className="barra">
              <IconButton icon={Paperclip} onClick={() => arquivo.current?.click()} disabled={p.enviandoArquivo} aria-label={p.enviandoArquivo ? 'Enviando arquivo' : 'Enviar arquivo'} />
              <input className="c360-campo-interno" value={p.texto} onChange={e => p.onTexto(e.target.value)} placeholder="Escreva uma mensagem" aria-label="Mensagem" />
              <Button type="submit" icon={Send} disabled={!p.texto.trim()}>Enviar</Button>
            </div>
          </form>
        </>
      )}

      {p.aba === 'pessoas' && (
        <div className="corpo">
          <div className="pessoa"><span><b>{p.voce}</b><small>Você{p.medico ? ', médico' : ', paciente'}</small></span><Icon icon={p.micOn ? Mic : MicOff} size={17} color="var(--icone)" /><Badge tone="success" dot>Na sala</Badge></div>
          <div className="pessoa"><span><b>{p.outro}</b><small>{p.medico ? 'Paciente' : 'Médico'}</small></span>{p.conectado ? <Badge tone="success" dot>Na sala</Badge> : <Badge tone="pending" dot>Ainda não entrou</Badge>}</div>
          {p.medico && <div><Button variant="secondary" icon={p.linkCopiado ? Check : Link2} onClick={p.onCopiarLink}>{p.linkCopiado ? 'Link copiado' : 'Copiar link da sala'}</Button></div>}
        </div>
      )}
    </aside>
  )
}

const CSS = `
.sala-painel { width: 420px; flex: none; min-width: 0; display: flex; flex-direction: column; overflow: hidden; background: #fff; color: var(--texto); border-radius: 20px; font-size: 13.5px; line-height: 1.45; outline: none; animation: sala-painel .35s var(--curva); }
@keyframes sala-painel { from { opacity: 0; transform: translateX(20px) } to { opacity: 1; transform: none } }
.az .sala-painel:focus-visible { outline: none; }
.az .sala-painel :focus-visible { outline-color: var(--azul); outline-offset: 2px; }
.sala-painel ::selection { background: rgba(63,107,218,.2); }
.sala-painel .topo { display: flex; align-items: center; gap: 8px; padding: 14px 14px 12px 20px; border-bottom: 1px solid var(--linha); }
.sala-painel .corpo { flex: 1; min-height: 0; overflow-y: auto; padding: 18px 20px; display: flex; flex-direction: column; gap: 18px; }
.sala-painel section + section { border-top: 1px solid var(--linha); padding-top: 18px; }
.sala-painel h2 { margin: 0 0 10px; font-size: 15px; font-weight: 600; }
.sala-painel b { font-weight: 600; } .sala-painel small { display: block; font-size: 12.5px; color: var(--texto-3); }
.sala-painel .linha { display: flex; align-items: center; gap: 12px; }
.sala-painel .vazio { margin: 0; font-size: 13px; color: var(--texto-3); }
.sala-painel .erro { margin: 10px 0 0; color: var(--erro); }
.sala-painel .insights { display: grid; gap: 14px; margin-top: 16px; }
.sala-painel .insights > div { display: grid; gap: 3px; }
.sala-painel .insights b { display: flex; align-items: center; gap: 7px; font-size: 13px; }
.sala-painel .insights time { margin-left: auto; font-weight: 400; font-size: 12.5px; color: var(--texto-3); }
.sala-painel .msg { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; margin-top: -6px; } .sala-painel .msg.meu { align-items: flex-end; }
.sala-painel .balao { max-width: 84%; padding: 9px 13px; border: 0; border-radius: 12px; background: var(--apagado); color: var(--texto); font: inherit; text-align: left; overflow-wrap: anywhere; }
.sala-painel .meu .balao { background: var(--azul-suave); }
.sala-painel .arquivo { cursor: pointer; padding: 6px; } .sala-painel .arquivo img { display: block; width: 100%; max-height: 170px; object-fit: cover; border-radius: 8px; }
.sala-painel .arquivo > span { display: flex; align-items: center; gap: 8px; padding: 6px; font-weight: 500; color: var(--azul-texto); }
.sala-painel .arquivo .nome { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--texto); }
.sala-painel .escrever { padding: 12px 14px; border-top: 1px solid var(--linha); }
.sala-painel .barra { display: flex; align-items: center; gap: 6px; padding: 5px; border: 1px solid var(--contorno-forte); border-radius: 12px; }
.sala-painel .barra input:not([hidden]) { flex: 1; min-width: 0; height: 34px; padding: 0 4px; font-size: 13.5px; }
.sala-painel .pessoa { display: flex; align-items: center; gap: 12px; } .sala-painel .pessoa > span:first-child { flex: 1; min-width: 0; }
@media (max-width: 860px) { .sala-painel { position: fixed; inset: 0; width: auto; z-index: 40; border-radius: 0; } .sala-painel .barra input:not([hidden]) { font-size: 16px; } }
`
