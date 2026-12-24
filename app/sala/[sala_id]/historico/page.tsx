'use client'
import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, FileText, MessageSquare } from '@/components/icones'
import { supabase } from '@/lib/supabase'
import { Badge, Button, Card, EmptyState, Icon } from '@/components/ui'
import { CascaPublica } from '@/components/publico/CascaPublica'

const SITUACAO: Record<string, { texto: string; tom: 'success' | 'warning' | 'neutral' }> = {
  encerrada: { texto: 'Encerrada', tom: 'neutral' }, em_andamento: { texto: 'Em andamento', tom: 'success' }, aguardando: { texto: 'Esperando o paciente', tom: 'warning' },
}
const QUEM: Record<string, string> = { medico: 'Médico', paciente: 'Paciente' }

export default function HistóricoSala() {
  const { sala_id } = useParams()
  const router = useRouter()
  const [sala, setSala] = useState<any>(null)
  const [msgs, setMsgs] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!sala_id) return
    Promise.all([
      supabase.from('teleconsultas').select('*').eq('sala_id', sala_id).single(),
      supabase.from('sala_mensagens').select('*').eq('sala_id', sala_id).order('criado_em', { ascending: true })
    ]).then(([{ data: s }, { data: m }]) => {
      setSala(s); setMsgs(m || []); setLoading(false)
    })
  }, [sala_id])

  const fmt = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
  const situacao = sala && (SITUACAO[sala.status] || { texto: sala.status, tom: 'neutral' as const })

  return (
    <CascaPublica largura={720} rodape={false}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="registro">
        <div><Button variant="ghost" size="sm" icon={ArrowLeft} onClick={() => router.back()}>Voltar</Button></div>
        {loading ? <div role="status" aria-label="Carregando o registro" style={{ display: 'grid', gap: 16 }}><div className="c360-skel" style={{ height: 130, borderRadius: 16 }} /><div className="c360-skel" style={{ height: 220, borderRadius: 16 }} /></div>
          : !sala && !msgs.length ? <Card><EmptyState icon={FileText} titulo="Registro não encontrado" descricao="Esta sala não existe mais ou é de outra clínica." /></Card> : (
          <>
            <Card>
              <h1>Registro da teleconsulta</h1>
              {sala && situacao && (
                <dl>
                  <div><dt>Situação</dt><dd><Badge tone={situacao.tom} dot>{situacao.texto}</Badge></dd></div>
                  <div><dt>Duração</dt><dd>{sala.duracao_segundos ? `${Math.max(1, Math.round(sala.duracao_segundos / 60))} min` : 'Não registrada'}</dd></div>
                  {sala.encerrada_em && <div><dt>Encerrada em</dt><dd>{fmt(sala.encerrada_em)}</dd></div>}
                  <div><dt>Sala</dt><dd style={{ overflowWrap: 'anywhere' }}>{sala.sala_id}</dd></div>
                </dl>
              )}
            </Card>
            <Card titulo={msgs.length ? `Mensagens (${msgs.length})` : 'Mensagens'}>
              {!msgs.length ? <EmptyState icon={MessageSquare} titulo="Nenhuma mensagem registrada" descricao="As mensagens guardadas do chat da sala aparecem aqui." />
                : <ul>{msgs.map((m, i) => (
                  <li key={i}>
                    <p className="de"><b>{QUEM[m.de] || m.de}</b>{m.hora}</p>
                    {m.msg && <p className="texto">{m.msg}</p>}
                    {m.url && m.tipo?.startsWith('image/') && <img src={m.url} alt={m.nome_arquivo || 'Imagem enviada'} />}
                    {m.url && m.tipo === 'application/pdf' && <a href={m.url} target="_blank" rel="noreferrer"><Icon icon={FileText} size={16} />Abrir PDF</a>}
                  </li>
                ))}</ul>}
            </Card>
          </>
        )}
      </div>
    </CascaPublica>
  )
}

const CSS = `
.registro { max-width: 720px; margin: 0 auto; display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; }
.registro h1 { margin: 0; font-size: 19px; font-weight: 600; letter-spacing: -.02em; }
.registro dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 16px; margin: 18px 0 0; }
.registro dt { font-size: 12.5px; color: var(--texto-3); } .registro dd { margin: 4px 0 0; font-size: 13.5px; font-weight: 500; }
.registro ul { list-style: none; margin: 0; padding: 0; } .registro li { padding: 12px 0; border-bottom: 1px solid var(--linha); } .registro li:first-child { padding-top: 0; } .registro li:last-child { border-bottom: 0; padding-bottom: 0; }
.registro .de { margin: 0; font-size: 12.5px; color: var(--texto-3); } .registro .de b { margin-right: 8px; font-size: 13.5px; font-weight: 500; color: var(--texto); }
.registro .texto { margin: 4px 0 0; font-size: 13.5px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
.registro li img { display: block; margin-top: 8px; max-width: 200px; border-radius: 10px; } .registro li a { display: inline-flex; align-items: center; gap: 7px; margin-top: 8px; font-size: 13px; font-weight: 500; color: var(--azul-texto); }
`
