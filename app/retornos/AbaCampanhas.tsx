'use client'
/** Campanhas de reativação enviadas: quantas saíram, quantas falharam e quem respondeu. */
import { useCallback, useEffect, useState } from 'react'
import { Megaphone, Play } from '@/components/icones'
import { Esqueleto, Numeros } from '@/components/pacientes/base'
import { fmtDataHora, telefoneBonito } from '@/components/retornos/datas'
import { Badge, Button, Card, Drawer, EmptyState, ProgressBar, type BadgeTone } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import type { MedicoCtx } from './page'
import { campanhasDemo, type Campanha } from './tipos'

const STATUS: Record<Campanha['status'], [string, BadgeTone]> = { rascunho: ['Rascunho', 'neutral'], enviando: ['Enviando', 'info'], concluida: ['Concluída', 'success'] }
const ENVIO: Record<string, { label: string; tone: BadgeTone }> = {
  pendente: { label: 'Na fila', tone: 'neutral' },
  processando: { label: 'Enviando', tone: 'info' },
  enviado: { label: 'Enviada', tone: 'info' },
  falhou: { label: 'Falhou', tone: 'danger' },
  respondeu: { label: 'Respondeu', tone: 'success' },
}

export default function AbaCampanhas({ medico, demo, irParaReativacao }: { medico: MedicoCtx; demo: boolean; irParaReativacao: () => void }) {
  const [lista, setLista] = useState<Campanha[]>([])
  const [carregando, setCarregando] = useState(true)
  const [aviso, setAviso] = useState<string | null>(null)
  const [aberta, setAberta] = useState<Campanha | null>(null)
  const [continuando, setContinuando] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    if (demo) { setLista(campanhasDemo()); setCarregando(false); return }
    try {
      const r = await fetch(`/api/reativacao?medico_id=${medico.id}&campanhas=1`)
      const j = await r.json()
      if (!r.ok) { setAviso(j.error || 'Não foi possível carregar a lista. Tente de novo.'); setLista([]) } else { setAviso(null); setLista(j.campanhas || []) }
    } catch { setAviso('Sem conexão com a internet. Confira e tente de novo.') }
    setCarregando(false)
  }, [demo, medico.id])
  useEffect(() => { carregar() }, [carregar])

  const continuar = async (c: Campanha) => {
    setContinuando(c.id)
    try {
      for (let i = 0; i < 200; i++) {
        const r = await fetch('/api/reativacao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'continuar', campanha_id: c.id }) })
        const j = await r.json()
        if (!r.ok) { notificar(j.error || 'O envio não continuou. Tente de novo.', 'erro'); break }
        setLista(l => l.map(x => x.id === c.id ? { ...x, ...j.campanha, respostas: x.respostas, pendentes: j.restantes } : x))
        if (j.foraHorario) { notificar('Os envios só saem entre 8h e 20h. Continua amanhã às 10h.', 'info'); break }
        if (j.concluida) { notificar('Campanha concluída'); break }
      }
    } catch { notificar('Sem conexão com a internet. Tente de novo.', 'erro') }
    finally { setContinuando(null) }
  }

  const tot = lista.reduce((a, c) => ({ env: a.env + c.enviados, resp: a.resp + (c.respostas || 0) }), { env: 0, resp: 0 })

  if (carregando) return <Card padding={0}><div style={{ paddingTop: 16 }}><Esqueleto linhas={4} /></div></Card>

  return (
    <>
      {aviso && <div className="gc-aviso" role="alert"><span style={{ flex: 1 }}>{aviso}</span><button type="button" className="gc-link" onClick={carregar}>Tentar de novo</button></div>}
      {!lista.length ? (!aviso && (
        <Card><EmptyState icon={Megaphone} titulo="Nenhuma campanha ainda" descricao="Convide pelo WhatsApp quem não aparece há meses. As respostas chegam em Mensagens." acao={<Button onClick={irParaReativacao}>Ver quem convidar</Button>} /></Card>
      )) : <>
        <Numeros itens={[{ rotulo: 'Campanhas', valor: lista.length }, { rotulo: 'Mensagens enviadas', valor: tot.env }, { rotulo: 'Respostas', valor: tot.resp, nota: tot.env ? `${Math.round((tot.resp / tot.env) * 100)}% de quem recebeu` : undefined }]} />
        <Card padding={0}><div className="gc-rolagem" style={{ paddingTop: 12 }}><table className="gc-tabela">
          <thead><tr><th>Campanha</th><th className="so-largo">Enviada em</th><th className="num so-largo">Pacientes</th><th className="num so-largo">Enviadas</th><th className="num so-grande">Falhas</th><th className="num">Respostas</th><th>Situação</th></tr></thead>
          <tbody>{lista.map(c => {
            const feitos = c.enviados + c.falhas
            return (
              <tr key={c.id}>
                <td style={{ whiteSpace: 'normal' }}>
                  <button type="button" className="gc-pessoa" onClick={() => setAberta(c)}><span className="nome">{c.nome}</span></button>
                  {c.status === 'enviando' && <span style={{ display: 'grid', gap: 6, padding: '4px 0 10px', maxWidth: 320 }}>
                    <ProgressBar valor={c.total_destinatarios ? (feitos / c.total_destinatarios) * 100 : 0} />
                    <span className="sub">{c.pendentes ?? c.total_destinatarios - feitos} na fila. Continua sozinha às 10h.</span>
                    {!demo && <span><Button size="sm" variant="secondary" icon={Play} disabled={continuando === c.id} onClick={() => continuar(c)}>{continuando === c.id ? 'Enviando…' : 'Continuar agora'}</Button></span>}
                  </span>}
                </td>
                <td className="so-largo">{fmtDataHora(c.criado_em)}</td><td className="num so-largo">{c.total_destinatarios}</td><td className="num so-largo">{c.enviados}</td>
                <td className="num so-grande" style={c.falhas ? { color: 'var(--erro)' } : undefined}>{c.falhas}</td><td className="num forte">{c.respostas || 0}</td>
                <td><Badge tone={STATUS[c.status][1]} dot>{STATUS[c.status][0]}</Badge></td>
              </tr>
            )
          })}</tbody>
        </table></div></Card>
      </>}
      {aberta && <DetalheCampanha c={aberta} medico={medico} demo={demo} onFechar={() => setAberta(null)} />}
    </>
  )
}

function DetalheCampanha({ c, medico, demo, onFechar }: { c: Campanha; medico: MedicoCtx; demo: boolean; onFechar: () => void }) {
  const [envios, setEnvios] = useState<any[] | null>(null)
  useEffect(() => {
    if (demo) {
      const nomes = ['Adriana Lopes Martins', 'Bruno Carvalho', 'Cecília Duarte', 'Elaine Souza Campos', 'Fábio Guimarães', 'Gabriela Matos', 'Heitor Vasconcelos', 'Isabela Cunha']
      setEnvios(nomes.map((n, i) => ({
        id: String(i), paciente_nome: n, telefone: '551198' + String(1000000 + i * 1234567).slice(0, 7),
        status: i === 3 ? 'falhou' : i % 3 === 0 ? 'respondeu' : 'enviado', erro: i === 3 ? 'Fora do prazo de 24h do WhatsApp' : null,
        enviado_em: c.criado_em,
      })))
      return
    }
    fetch(`/api/reativacao?medico_id=${medico.id}&campanha_id=${c.id}`).then(r => r.json()).then(j => setEnvios(j.envios || [])).catch(() => setEnvios([]))
  }, [c.id, c.criado_em, demo, medico.id])

  const ordem: Record<string, number> = { respondeu: 0, falhou: 1, enviado: 2, processando: 3, pendente: 4 }
  return (
    <Drawer titulo={c.nome} onClose={onFechar} largura={480}>
      <div style={{ display: 'grid', gap: 18 }}>
        <div><p className="gc-apoio" style={{ marginBottom: 6 }}>Mensagem{c.filtro?.meses ? ` para quem não vinha há ${c.filtro.meses} meses` : ''}</p>
          <div style={{ fontSize: 14, lineHeight: 1.55, whiteSpace: 'pre-wrap', padding: '12px 14px', borderRadius: 12, background: 'var(--apagado)' }}>{c.mensagem}</div></div>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}><Badge tone="info" dot>{c.enviados} enviadas</Badge><Badge tone="success" dot>{c.respostas || 0} respostas</Badge><Badge tone={c.falhas ? 'danger' : 'neutral'} dot>{c.falhas} falhas</Badge></div>
        <div>
          <h3 className="gc-h2" style={{ marginBottom: 4 }}>Quem recebeu</h3>
          {!envios ? <div className="c360-skel" style={{ height: 180, borderRadius: 12 }} /> : !envios.length ? <p className="gc-apoio">Nenhum envio registrado.</p> : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{[...envios].sort((a, b) => (ordem[a.status] ?? 9) - (ordem[b.status] ?? 9)).map(e => {
              const st = ENVIO[e.status] || ENVIO.pendente
              return <li key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--linha)', fontSize: 13.5 }}><span style={{ flex: 1, minWidth: 0 }}><b style={{ fontWeight: 500 }}>{e.paciente_nome || 'Paciente'}</b><span style={{ display: 'block', fontSize: 13, color: 'var(--texto-2)' }}>{telefoneBonito(e.telefone)}</span>{e.erro && <span style={{ fontSize: 13, color: 'var(--erro)' }}>{e.erro}</span>}</span><Badge tone={st.tone} dot>{st.label}</Badge></li>
            })}</ul>
          )}
        </div>
      </div>
    </Drawer>
  )
}
