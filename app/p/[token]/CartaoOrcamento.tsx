'use client'
/** Orçamento no portal: itens, total, forma de pagamento e aprovação com nome completo ("li e aceito"). */
import { useState } from 'react'
import { Badge, Button, Field, Input, Textarea } from '@/components/ui'
import { AvisoPortal, GRANDE, Secao } from './pecas'
import { TZ, type Orcamento } from './tipos'

const brl = (n: number) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
type Resposta = { resposta: 'aprovar' | 'recusar'; nome: string; condicao: string | null; motivo: string }

export function CartaoOrcamento({ o, token, demo, aoResponder }: { o: Orcamento; token: string; demo?: boolean; aoResponder: (r: Resposta) => void }) {
  const [condicao, setCondicao] = useState<string | null>(o.condicoes.length === 1 ? o.condicoes[0] : null)
  const [nome, setNome] = useState('')
  const [aceito, setAceito] = useState(false)
  const [recusando, setRecusando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const aberto = o.status === 'enviado' || o.status === 'visto'

  async function responder(resposta: Resposta['resposta']) {
    const dados: Resposta = { resposta, nome, condicao, motivo }
    if (demo) { aoResponder(dados); return }
    setEnviando(true); setErro(null)
    try {
      const r = await fetch(`/api/portal/${token}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'orcamento', orcamento_id: o.id, ...dados }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.erro || 'Não deu certo agora. Tente de novo.'); return }
      aoResponder(dados)
    } catch { setErro('Sem conexão. Confira sua internet e tente de novo.') }
    finally { setEnviando(false) }
  }

  const bruto = o.itens.reduce((s, i) => s + i.quantidade * i.valor_unitario, 0)
  const situacao = o.status === 'aprovado' ? <Badge tone="success" dot>Aprovado</Badge> : o.status === 'recusado' ? <Badge tone="neutral" dot>Recusado</Badge>
    : o.status === 'expirado' ? <Badge tone="neutral" dot>Vencido</Badge> : <Badge tone="warning" dot>Falta sua resposta</Badge>

  return (
    <Secao titulo={`Orçamento ${String(o.numero).padStart(4, '0')}`} lado={situacao}>
      <div style={{ display: 'grid', gap: 10 }}>
        {o.itens.map((i, k) => (
          <div key={k} style={{ display: 'flex', gap: 12, fontSize: 15 }}>
            <span style={{ flex: 1 }}>{i.descricao}{i.quantidade !== 1 && <span style={{ color: 'var(--texto-2)' }}>, {i.quantidade} vezes</span>}</span>
            <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{brl(i.quantidade * i.valor_unitario)}</span>
          </div>
        ))}
        {o.desconto > 0 && <div style={{ display: 'flex', fontSize: 15, color: 'var(--ok)' }}><span style={{ flex: 1 }}>Desconto</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>-{brl(o.desconto)}</span></div>}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, paddingTop: 12, borderTop: '1px solid var(--linha)' }}>
          <span style={{ flex: 1, fontSize: 15, color: 'var(--texto-2)' }}>Total{o.desconto > 0 ? ` (antes ${brl(bruto)})` : ''}</span>
          <span style={{ fontSize: 24, fontWeight: 600, letterSpacing: '-.02em', fontVariantNumeric: 'tabular-nums' }}>{brl(o.total)}</span>
        </div>
      </div>
      {o.observacoes && <p style={{ margin: 0, fontSize: 15, color: 'var(--texto-2)', whiteSpace: 'pre-wrap' }}>{o.observacoes}</p>}
      <p style={{ margin: 0, fontSize: 14, color: 'var(--texto-2)' }}>
        {o.status === 'aprovado'
          ? <>Aprovado{o.aceito_por ? ` por ${o.aceito_por}` : ''}{o.respondido_em ? ` em ${new Date(o.respondido_em).toLocaleString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}` : ''}{o.condicao_escolhida ? `, ${o.condicao_escolhida}` : ''}. A recepção vai falar com você para agendar.</>
          : o.status === 'expirado' ? 'Este orçamento venceu. Peça um novo à clínica.' : `Vale até ${new Date(o.validade + 'T12:00:00').toLocaleDateString('pt-BR')}.`}
      </p>

      {aberto && !recusando && (
        <div style={{ display: 'grid', gap: 16 }}>
          {o.condicoes.length > 0 && (
            <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'grid', gap: 8 }}>
              <legend style={{ padding: 0, marginBottom: 8, fontSize: 15, fontWeight: 500 }}>Como prefere pagar?</legend>
              {o.condicoes.map(c => (
                <label key={c} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 50, boxSizing: 'border-box', padding: '10px 14px', borderRadius: 12, border: `1px solid ${condicao === c ? 'var(--azul)' : 'var(--contorno)'}`, background: condicao === c ? 'var(--azul-suave)' : '#fff', fontSize: 15, cursor: 'pointer' }}>
                  <input type="radio" name={'cond-' + o.id} checked={condicao === c} onChange={() => setCondicao(c)} style={{ width: 18, height: 18, margin: 0, accentColor: 'var(--azul)' }} /> {c}
                </label>
              ))}
            </fieldset>
          )}
          <Field label="Seu nome completo"><Input value={nome} onChange={e => setNome(e.target.value)} autoComplete="name" aria-label="Seu nome completo" style={{ height: 50, fontSize: 16 }} /></Field>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 12, fontSize: 15, lineHeight: 1.45, cursor: 'pointer' }}>
            <input type="checkbox" checked={aceito} onChange={e => setAceito(e.target.checked)} style={{ width: 20, height: 20, margin: 0, marginTop: 1, flexShrink: 0, accentColor: 'var(--azul)' }} />
            Li e aceito este orçamento. Entendo que a data e a hora da aprovação ficam registradas.
          </label>
          {erro && <AvisoPortal>{erro}</AvisoPortal>}
          <div style={{ display: 'grid', gap: 8 }}>
            <Button size="lg" block style={GRANDE} disabled={enviando || !aceito || nome.trim().length < 5 || (o.condicoes.length > 0 && !condicao)} onClick={() => responder('aprovar')}>{enviando ? 'Enviando…' : 'Aprovar orçamento'}</Button>
            <Button size="lg" block variant="ghost" style={GRANDE} onClick={() => setRecusando(true)}>Não quero agora</Button>
          </div>
        </div>
      )}
      {aberto && recusando && (
        <div style={{ display: 'grid', gap: 12 }}>
          <Field label="Quer contar o motivo? (opcional)"><Textarea rows={2} value={motivo} onChange={e => setMotivo(e.target.value)} aria-label="Motivo" style={{ fontSize: 16 }} /></Field>
          {erro && <AvisoPortal>{erro}</AvisoPortal>}
          <Button size="lg" block variant="secondary" style={GRANDE} disabled={enviando} onClick={() => responder('recusar')}>{enviando ? 'Enviando…' : 'Recusar orçamento'}</Button>
          <Button size="lg" block variant="ghost" style={GRANDE} onClick={() => setRecusando(false)}>Voltar</Button>
        </div>
      )}
    </Secao>
  )
}
