'use client'
/** Planos com "Quero este plano" (vira pedido por e-mail para a equipe liberar). Aparece em Plano e créditos e nas telas bloqueadas pelo plano. */
import { useState } from 'react'
import { Check } from '@/components/icones'
import { Button, Card, SegmentedControl } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { PLANOS_PAGOS } from '@/lib/planos'
import { CUSTO, PACOTES, PROFISSIONAL_EXTRA, fmtCreditos } from '@/lib/creditos'
import { tokenSessao } from '@/lib/supabase'
import { usePlano } from '@/lib/usePlano'
import { avisoDemo, ehDemo } from '@/lib/demo'

const CSS = `
.pln-cab { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.pln-cab h2, .pln-tit { flex: 1; margin: 0; font-size: 17px; font-weight: 600; letter-spacing: -.02em; }
.pln-grade { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; margin-top: 18px; }
.pln-plano { display: flex; flex-direction: column; gap: 14px; padding: 20px; border: 1px solid var(--linha); border-radius: 14px; min-width: 0; }
.pln-plano[data-destaque] { border-color: var(--azul); }
.pln-plano h3 { margin: 0; display: flex; align-items: baseline; justify-content: space-between; gap: 8px; font-size: 15px; font-weight: 600; }
.pln-plano h3 span { font-size: 12.5px; font-weight: 500; color: var(--azul-texto); }
.pln-apoio { margin: 2px 0 0; font-size: 13px; line-height: 1.5; color: var(--texto-3); }
.pln-preco { font-size: 28px; font-weight: 600; letter-spacing: -.03em; line-height: 1; font-variant-numeric: tabular-nums; }
.pln-preco small { font-size: 13px; font-weight: 400; letter-spacing: 0; color: var(--texto-2); }
.pln-plano ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; flex: 1; font-size: 13.5px; line-height: 1.45; color: var(--texto-2); }
.pln-plano li { display: flex; gap: 8px; align-items: flex-start; } .pln-plano li svg { flex-shrink: 0; margin-top: 2px; color: var(--icone); }
.pln-plano li:first-child { color: var(--texto); font-weight: 500; }
.pln-ok { margin: 0; font-size: 13px; line-height: 1.45; color: var(--ok); }
.pln-atual { margin: 0; height: 34px; display: grid; place-items: center; border-radius: 10px; background: var(--apagado); font-size: 13.5px; font-weight: 500; color: var(--texto-2); }
.pln-lista { margin: 14px 0 0; padding: 0; list-style: none; }
.pln-lista li { display: flex; align-items: center; gap: 8px 16px; min-height: 46px; padding: 6px 0; box-sizing: border-box; border-bottom: 1px solid var(--linha); font-size: 13.5px; color: var(--texto-2); flex-wrap: wrap; }
.pln-lista li:last-child { border-bottom: 0; }
.pln-lista li > span:first-child { flex: 1 1 200px; min-width: 0; } .pln-lista b { font-weight: 500; color: var(--texto); font-variant-numeric: tabular-nums; }
`

export function TabelaPlanos({ recurso }: { recurso?: string }) {
  const [ciclo, setCiclo] = useState<'mensal' | 'anual'>('mensal')
  const [pedido, setPedido] = useState<string | null>(null)
  const [enviando, setEnviando] = useState<string | null>(null)
  const planoAtual = usePlano()

  async function pedir(id: string, nome: string) {
    if (ehDemo()) { avisoDemo('Demonstração: nenhum pedido foi enviado.'); return }
    setEnviando(id)
    try {
      const t = tokenSessao()
      const r = await fetch('/api/planos/interesse', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) }, body: JSON.stringify({ recurso, plano: PLANOS_PAGOS.some(p => p.id === id) ? `${nome} (${ciclo})` : nome }) })
      if (!r.ok) throw new Error()
      setPedido(id)
    } catch { notificar('O pedido não foi enviado. Confira a conexão e tente de novo.', 'erro') }
    finally { setEnviando(null) }
  }

  const extras = [
    ...PACOTES.map(pc => ({ id: pc.id, nome: `Mais ${pc.creditos} créditos`, apoio: 'Pacote extra, vale 60 dias', preco: `R$ ${pc.preco}`, pedido: `pacote de ${pc.creditos} créditos`, ok: 'Pedido recebido. Liberamos os créditos em seguida.' })),
    { id: 'prof', nome: 'Profissional adicional', apoio: `Mais uma pessoa atendendo, com mais ${PROFISSIONAL_EXTRA.creditos} créditos por mês`, preco: `R$ ${PROFISSIONAL_EXTRA.preco} por mês`, pedido: 'profissional adicional', ok: 'Pedido recebido.' },
  ]
  const custos: [string, number][] = [
    ['Consulta gravada com prontuário pela IA, até cerca de 20 minutos', CUSTO.consulta],
    ['Cada 20 minutos a mais de consulta', CUSTO.bloco_extra],
    ['Ver o texto enquanto grava (opcional)', CUSTO.ao_vivo],
    ['Prontuário pela IA a partir de texto digitado ou ditado', CUSTO.digitado],
    ['Análise de exame', CUSTO.exame],
    ['3 perguntas ao assistente de IA', 1],
    ['Conversa atendida pela Sofia, por paciente e por dia', CUSTO.sofia],
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <Card padding={24}>
        <div className="pln-cab">
          <h2>Planos</h2>
          <SegmentedControl value={ciclo} onChange={setCiclo} options={[{ value: 'mensal', label: 'Mensal' }, { value: 'anual', label: 'Anual, 10% menos' }]} />
        </div>
        <div className="pln-grade">
          {PLANOS_PAGOS.map(p => (
            <section key={p.id} className="pln-plano" data-destaque={p.destaque || undefined} aria-label={`Plano ${p.nome}`}>
              <div>
                <h3>{p.nome}{p.destaque && <span>Mais escolhido</span>}</h3>
                <p className="pln-apoio">{p.para}</p>
              </div>
              <div className="pln-preco">R$ {ciclo === 'mensal' ? p.mensal : p.anualMes} <small>por mês{ciclo === 'anual' ? ', no plano anual' : ''}</small></div>
              <ul>{[`${p.creditos.toLocaleString('pt-BR')} créditos de IA por mês, cerca de ${p.creditos.toLocaleString('pt-BR')} consultas`, ...p.itens].map(i => <li key={i}><Check size={15} />{i}</li>)}</ul>
              {planoAtual === p.id ? <p className="pln-atual">Seu plano atual</p>
                : pedido === p.id ? <p className="pln-ok" role="status">Pedido recebido. A equipe do Clinical 360 fala com você para ativar.</p>
                : <Button variant={p.destaque ? 'primary' : 'secondary'} onClick={() => pedir(p.id, p.nome)} disabled={!!enviando}>{enviando === p.id ? 'Enviando' : `Quero o ${p.nome}`}</Button>}
            </section>
          ))}
        </div>
      </Card>

      <Card padding={24}>
        <h2 className="pln-tit">Créditos e profissionais a mais</h2>
        <ul className="pln-lista">
          {extras.map(x => (
            <li key={x.id}>
              <span><b>{x.nome}</b><span className="pln-apoio" style={{ display: 'block' }}>{x.apoio}</span></span>
              <b>{x.preco}</b>
              {pedido === x.id ? <p className="pln-ok" role="status">{x.ok}</p>
                : <Button size="sm" variant="secondary" aria-label={`Pedir ${x.pedido}`} onClick={() => pedir(x.id, x.pedido)} disabled={!!enviando}>{enviando === x.id ? 'Enviando' : 'Pedir'}</Button>}
            </li>
          ))}
        </ul>
      </Card>

      <Card padding={24}>
        <h2 className="pln-tit">Quanto cada uso gasta</h2>
        <p className="pln-apoio" style={{ marginTop: 4, maxWidth: 640 }}>
          Os créditos renovam todo mês e não acumulam. Agenda, prontuário digitado à mão, confirmações e lembretes no WhatsApp não usam créditos. Gerar de novo o mesmo prontuário no mesmo dia não gasta outro crédito.
        </p>
        <ul className="pln-lista">
          {custos.map(([t, c]) => <li key={t}><span>{t}</span><b>{fmtCreditos(c)} {c === 1 ? 'crédito' : 'créditos'}</b></li>)}
        </ul>
      </Card>
    </div>
  )
}
