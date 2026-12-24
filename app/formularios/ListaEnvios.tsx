'use client'
/** Formulários enviados: quem respondeu, quem falta e quem deixou o link vencer. */
import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Send } from '@/components/icones'
import { Esqueleto } from '@/components/pacientes/base'
import { Badge, Button, Card, EmptyState, Tabs, type BadgeTone } from '@/components/ui'
import { comDemo, ehDemo } from '@/lib/demo'
import { log } from '@/lib/logger'
import { supabase } from '@/lib/supabase'
import { enviosDemo } from './demo'

type Envio = { id: string; nome_paciente: string; telefone: string | null; status: string; enviado_em: string; preenchido_em: string | null; expira_em: string; origem: string; template: { nome: string } | null }
type Filtro = 'todos' | 'pendente' | 'preenchido' | 'expirado'
const STATUS: Record<string, [string, BadgeTone]> = { pendente: ['Aguardando', 'warning'], preenchido: ['Respondido', 'success'], expirado: ['Link vencido', 'neutral'], cancelado: ['Cancelado', 'neutral'] }
const ORIGEM: Record<string, string> = { manual: 'Enviado pela equipe', agenda_publica: 'Pela agenda online', agendamento_interno: 'Junto com o agendamento' }
const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export default function ListaEnvios({ clinicaId }: { clinicaId: string }) {
  const router = useRouter()
  const [envios, setEnvios] = useState<Envio[] | null>(null)
  const [erro, setErro] = useState(false)
  const [filtro, setFiltro] = useState<Filtro>('todos')

  const carregar = useCallback(async () => {
    if (ehDemo()) { setEnvios(enviosDemo() as any); return }
    setErro(false); setEnvios(null)
    const { data, error } = await supabase.from('formularios_envios')
      .select('id, nome_paciente, telefone, status, enviado_em, preenchido_em, expira_em, origem, template:formularios_templates(nome)')
      .eq('clinica_id', clinicaId).order('enviado_em', { ascending: false }).limit(200)
    if (error) { log.error('Envios de formulário não carregaram', error); setErro(true) }
    setEnvios((data || []) as any)
  }, [clinicaId])
  useEffect(() => { carregar() }, [carregar])

  if (!envios) return <Card padding={0}><div style={{ paddingTop: 16 }}><Esqueleto linhas={5} /></div></Card>
  if (erro) return <Card><EmptyState icon={Send} titulo="Os envios não carregaram" descricao="Confira a conexão com a internet e tente de novo." acao={<Button variant="secondary" onClick={carregar}>Tentar de novo</Button>} /></Card>
  if (!envios.length) return <Card><EmptyState icon={Send} titulo="Nenhum formulário enviado" descricao="Escolha um formulário e envie a um paciente. As respostas chegam aqui." /></Card>
  const de = (f: Filtro) => f === 'todos' ? envios : envios.filter(e => e.status === f)
  const lista = de(filtro)

  return (
    <Card padding={0}>
      <div className="gc-barra"><div className="gc-filtros"><Tabs style={{ marginBottom: 0 }} ativa={filtro} onChange={f => setFiltro(f as Filtro)} tabs={([['todos', 'Todos'], ['pendente', 'Aguardando'], ['preenchido', 'Respondidos'], ['expirado', 'Vencidos']] as [Filtro, string][]).map(([id, l]) => ({ id, label: `${l} ${de(id).length}` }))} /></div></div>
      {!lista.length ? <EmptyState icon={Send} titulo="Nenhum envio nesta situação" /> : (
        <div className="gc-rolagem"><table className="gc-tabela">
          <thead><tr><th>Paciente</th><th className="so-largo">Formulário</th><th className="so-grande">Enviado em</th><th className="so-grande">Respondido em</th><th>Situação</th><th aria-label="Ações" /></tr></thead>
          <tbody>{lista.map(e => {
            const [texto, tom] = STATUS[e.status] || STATUS.pendente
            return (
              <tr key={e.id}>
                <td className="forte" style={{ whiteSpace: 'normal' }}>{e.nome_paciente}<span className="sub gc-so-celular">{e.template?.nome || 'Formulário'}</span></td>
                <td className="so-largo" style={{ whiteSpace: 'normal' }}>{e.template?.nome || 'Formulário'}<span className="sub">{ORIGEM[e.origem] || e.origem}</span></td>
                <td className="so-grande">{quando(e.enviado_em)}</td><td className="so-grande">{e.preenchido_em ? quando(e.preenchido_em) : ''}</td>
                <td><Badge tone={tom} dot>{texto}</Badge></td>
                <td style={{ textAlign: 'right' }}>{e.status === 'preenchido' && <button type="button" className="gc-link" aria-label={`Ver respostas de ${e.nome_paciente}`} onClick={() => router.push(comDemo('/formularios/respostas/' + e.id))}>Ver respostas</button>}</td>
              </tr>
            )
          })}</tbody>
        </table></div>
      )}
    </Card>
  )
}
