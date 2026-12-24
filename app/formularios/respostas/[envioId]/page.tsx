'use client'
/** Respostas de um paciente a um formulário, com o resumo da IA em cima. */
import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft, ClipboardList, Sparkles } from '@/components/icones'
import { EstiloGestao, Pares } from '@/components/pacientes/base'
import { formatarTelefone } from '@/components/pacientes/formatos'
import { usePageHeader } from '@/components/shell/header-context'
import { Button, Card, EmptyState, Icon } from '@/components/ui'
import { comDemo, ehDemo } from '@/lib/demo'
import type { Campo } from '@/lib/formularios/types'
import { supabase } from '@/lib/supabase'
import { respostaDemo } from '../../demo'

type DadosResposta = {
  envio: {
    id: string
    nome_paciente: string
    telefone: string | null
    email: string | null
    enviado_em: string
    preenchido_em: string | null
    paciente_id: string | null
    medico_id: string | null
  }
  template: {
    id: string
    nome: string
    descricao: string | null
    campos: Campo[]
  }
  resposta: {
    id: string
    respostas: Record<string, any>
    resumo_ia: string | null
    preenchido_em: string
  } | null
}

export default function VerRespostaPage() {
  const router = useRouter()
  const params = useParams()
  const envioId = params.envioId as string

  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [dados, setDados] = useState<DadosResposta | null>(null)
  const [resumoGerando, setResumoGerando] = useState(false)

  useEffect(() => {
    async function carregar() {
      // Demonstração: envio e resposta fictícios
      if (ehDemo()) { setDados(respostaDemo(envioId) as any); setLoading(false); return }
      try {
        const rawMedico = localStorage.getItem('medico')
        const rawAdmin = localStorage.getItem('clinica_admin')
        if (!rawMedico && !rawAdmin) {
          router.replace('/login')
          return
        }

        const { data: envio, error: errEnvio } = await supabase
          .from('formularios_envios')
          .select(`
            id, nome_paciente, telefone, email, enviado_em, preenchido_em,
            paciente_id, medico_id, status, resposta_id, template_id
          `)
          .eq('id', envioId)
          .single()

        if (errEnvio || !envio) {
          setErro('Este envio não existe mais ou é de outra clínica.')
          return
        }

        const { data: template } = await supabase
          .from('formularios_templates')
          .select('id, nome, descricao, campos')
          .eq('id', envio.template_id)
          .single()

        let resposta = null
        if (envio.resposta_id) {
          const { data: r } = await supabase
            .from('formularios_respostas')
            .select('id, respostas, resumo_ia, preenchido_em')
            .eq('id', envio.resposta_id)
            .single()
          resposta = r

          // Se ainda não tem resumo IA, aguarda 3s e tenta de novo (resumo é gerado em background)
          if (r && !r.resumo_ia) {
            setResumoGerando(true)
            setTimeout(async () => {
              const { data: r2 } = await supabase
                .from('formularios_respostas')
                .select('id, respostas, resumo_ia, preenchido_em')
                .eq('id', envio.resposta_id)
                .single()
              if (r2?.resumo_ia) {
                setDados(prev => prev ? { ...prev, resposta: r2 as any } : null)
              }
              setResumoGerando(false)
            }, 3000)
          }
        }

        setDados({
          envio: envio as any,
          template: template as any,
          resposta: resposta as any,
        })
      } catch {
        setErro('As respostas não carregaram. Confira a conexão e tente de novo.')
      } finally {
        setLoading(false)
      }
    }
    carregar()
  }, [envioId, router])

  usePageHeader('Respostas do paciente', dados?.envio.nome_paciente)
  const voltar = <Link className="gc-link" href={comDemo('/formularios')} style={{ gap: 4, justifySelf: 'start' }}><Icon icon={ChevronLeft} size={15} />Formulários</Link>

  if (loading) return <div className="c360-pagina gc" role="status" aria-label="Carregando"><EstiloGestao /><div className="c360-skel" style={{ height: 120, borderRadius: 16 }} /><div className="c360-skel" style={{ height: 320, borderRadius: 16 }} /></div>
  if (erro || !dados?.template) return <div className="c360-pagina gc"><EstiloGestao />{voltar}<Card><EmptyState icon={ClipboardList} titulo="Não dá para abrir as respostas" descricao={erro || 'O formulário deste envio foi excluído.'} acao={<Button variant="secondary" onClick={() => router.push(comDemo('/formularios'))}>Ver formulários</Button>} /></Card></div>

  const { envio, template, resposta } = dados
  const campos = Array.isArray(template.campos) ? template.campos : []
  return (
    <div className="c360-pagina gc">
      <EstiloGestao />{voltar}
      <div className="gc-duas">
        <div className="gc-coluna">
          {!resposta ? <Card><EmptyState icon={ClipboardList} titulo="Ainda sem resposta" descricao={`O formulário foi enviado em ${formatarData(envio.enviado_em)}.`} /></Card> : <>
            <Card>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}><Icon icon={Sparkles} size={18} color="var(--azul)" /><h2 className="gc-h2">Resumo da IA</h2></div>
              <div aria-live="polite" style={{ fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', color: resposta.resumo_ia ? 'var(--texto)' : 'var(--texto-2)' }}>{resposta.resumo_ia || (resumoGerando ? 'O resumo está sendo escrito. Leva alguns segundos.' : 'O resumo ainda não ficou pronto. As respostas completas estão logo abaixo.')}</div>
            </Card>
            <Card padding={0}>
              <div className="gc-barra"><h2 className="gc-h2" style={{ flex: 1 }}>{template.nome}</h2><span className="gc-apoio">{campos.length} {campos.length === 1 ? 'pergunta' : 'perguntas'}</span></div>
              <dl style={{ margin: 0, padding: '0 20px 8px' }}>{campos.map(c => {
                const v = formatarValor(resposta.respostas?.[c.id])
                return <div key={c.id} style={{ padding: '12px 0', borderTop: '1px solid var(--linha)' }}><dt style={{ fontSize: 13, color: 'var(--texto-2)' }}>{c.label}</dt><dd style={{ margin: '4px 0 0', fontSize: 14, lineHeight: 1.55, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: v ? 'var(--texto)' : 'var(--texto-3)' }}>{v || 'Não respondeu'}</dd></div>
              })}</dl>
            </Card>
          </>}
        </div>
        <aside className="gc-lado"><Card>
          <Pares itens={[['Paciente', envio.nome_paciente], ['Telefone', envio.telefone && formatarTelefone(envio.telefone)], ['Email', envio.email], ['Enviado', formatarData(envio.enviado_em)], ['Respondido', resposta && formatarData(resposta.preenchido_em)]]} />
          {envio.paciente_id && <Button variant="secondary" block style={{ marginTop: 14 }} onClick={() => router.push(comDemo('/pacientes/' + envio.paciente_id))}>Abrir ficha</Button>}
        </Card></aside>
      </div>
    </div>
  )
}

function formatarValor(v: any): string {
  if (v === undefined || v === null || v === '') {
    return ''
  }
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não'
  if (Array.isArray(v)) return v.join(', ')
  return String(v)
}

function formatarData(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  } catch {
    return iso
  }
}
