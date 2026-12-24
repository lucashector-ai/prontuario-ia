'use client'
/** Formulário que o paciente responde pelo link. Celular primeiro; o azul só aparece quando ele termina. */
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { TelaAzul, TituloAzul } from '@/components/azul'
import { CascaPublica, Spinner, cartaoPublico } from '@/components/publico/CascaPublica'
import { CircleAlert } from '@/components/icones'
import { Button, Icon, ProgressBar } from '@/components/ui'
import { CLINICA_DEMO, ehDemo, MEDICO_DEMO } from '@/lib/demo'
import type { Campo } from '@/lib/formularios/types'
import RenderizadorCampo from './RenderizadorCampo'

const vazia = (v: any) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)
type Estado = 'loading' | 'preencher' | 'enviado' | 'erro' | 'ja_preenchido'

type DadosForm = {
  envio: { id: string; nome_paciente: string; expira_em: string }
  template: { id: string; nome: string; descricao: string | null; campos: Campo[] }
  clinica: { nome: string; logo_url: string | null }
  medico: { nome: string; especialidade: string | null } | null
}

export default function FormularioPublicoPage() {
  const params = useParams()
  const clinicaSlug = params.clinica as string
  const token = params.token as string

  const [estado, setEstado] = useState<Estado>('loading')
  const [mensagemErro, setMensagemErro] = useState<string>('')
  const [dados, setDados] = useState<DadosForm | null>(null)
  const [respostas, setRespostas] = useState<Record<string, any>>({})
  const [enviando, setEnviando] = useState(false)
  const [erroValidacao, setErroValidacao] = useState<string | null>(null)
  const [faltando, setFaltando] = useState<string | null>(null)

  useEffect(() => {
    async function carregar() {
      try {
        if (token === 'demo' && ehDemo()) {
          const t = (await import('@/app/formularios/demo')).TEMPLATES_DEMO[0]
          setDados({ envio: { id: 'demo', nome_paciente: 'Ana', expira_em: '' }, template: { id: t.id, nome: t.nome, descricao: 'Leva uns 3 minutos.', campos: t.campos }, clinica: CLINICA_DEMO, medico: MEDICO_DEMO })
          setEstado('preencher')
          return
        }
        const res = await fetch(`/api/formularios/buscar?token=${token}&clinica=${clinicaSlug}`)
        const data = await res.json()

        if (res.status === 409) {
          setEstado('ja_preenchido')
          return
        }
        if (!res.ok || data.erro) {
          setMensagemErro(data.erro || 'Este link não é válido. Peça um novo link à clínica.')
          setEstado('erro')
          return
        }
        setDados(data as DadosForm)
        setEstado('preencher')
      } catch {
        setMensagemErro('O formulário não carregou. Confira sua internet e abra o link de novo.')
        setEstado('erro')
      }
    }
    carregar()
  }, [clinicaSlug, token])

  function atualizarResposta(campoId: string, valor: any) {
    setRespostas(prev => ({ ...prev, [campoId]: valor }))
    setErroValidacao(null)
    if (campoId === faltando) setFaltando(null)
  }

  async function enviar() {
    if (!dados) return
    const falta = dados.template.campos.find(c => c.obrigatorio && vazia(respostas[c.id]))
    if (falta) {
      setFaltando(falta.id)
      const el = document.getElementById('campo-' + falta.id)
      el?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
      el?.querySelector<HTMLElement>('input, textarea, button')?.focus({ preventScroll: true })
      return
    }
    if (token === 'demo' && ehDemo()) { setEstado('enviado'); window.scrollTo(0, 0); return }
    setEnviando(true)
    setErroValidacao(null)
    try {
      const res = await fetch('/api/formularios/responder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, respostas }),
      })
      const data = await res.json()
      if (!data.sucesso) {
        setErroValidacao(data.erro || 'Não foi possível enviar suas respostas. Tente de novo em instantes.')
        setEnviando(false)
        return
      }
      setEstado('enviado')
      window.scrollTo(0, 0)
    } catch {
      setErroValidacao('Sem conexão. Suas respostas continuam aqui: confira a internet e envie de novo.')
      setEnviando(false)
    }
  }

  if (estado === 'loading') return <CascaPublica largura={640} rodape={false}><div role="status" aria-label="Carregando o formulário" style={{ display: 'grid', placeItems: 'center', padding: '64px 0' }}><Spinner tamanho={28} /></div></CascaPublica>
  if (estado === 'erro') return <Recado titulo="Este link não abriu" texto={mensagemErro} />
  if (estado === 'ja_preenchido') return <Recado titulo="Você já respondeu" texto="A clínica já tem suas respostas. Se precisar mudar alguma coisa, peça um novo link." />
  if (!dados) return null

  if (estado === 'enviado') return (
    <TelaAzul topo={<span style={{ fontSize: 17, fontWeight: 500 }}>{dados.clinica.nome}</span>} rodape={<span>Você já pode fechar esta página.</span>}>
      <div role="status"><TituloAzul apoio={dados.medico ? `${dados.medico.nome} vai ler antes da consulta. Obrigado por responder.` : 'A equipe vai ler antes da consulta. Obrigado por responder.'}>Recebemos suas respostas</TituloAzul></div>
    </TelaAzul>
  )

  const campos = dados.template.campos
  const respondidas = campos.filter(c => !vazia(respostas[c.id])).length

  return (
    <CascaPublica clinica={dados.clinica} largura={640}>
      <main style={{ maxWidth: 640, margin: '0 auto', display: 'grid', gap: 12, gridTemplateColumns: 'minmax(0,1fr)' }}>
        <div style={{ padding: '4px 4px 8px' }}>
          <h1 style={{ fontSize: 26, fontWeight: 600, margin: 0, letterSpacing: '-.025em', lineHeight: 1.2, textWrap: 'balance' as any }}>{dados.template.nome}</h1>
          {dados.medico && <p style={APOIO}>Para {dados.medico.nome}{dados.medico.especialidade ? `, ${dados.medico.especialidade.toLowerCase()}` : ''}</p>}
          {dados.template.descricao && <p style={APOIO}>{dados.template.descricao}</p>}
        </div>
        <div style={{ position: 'sticky', top: 0, zIndex: 2, background: 'var(--fundo-solido)', padding: '8px 4px 10px', display: 'grid', gap: 8 }}>
          <span style={{ fontSize: 14, color: 'var(--texto-2)', fontVariantNumeric: 'tabular-nums' }}>{respondidas} de {campos.length} respondidas</span>
          <ProgressBar valor={campos.length ? Math.round((respondidas / campos.length) * 100) : 0} />
        </div>

        {campos.map(campo => (
          <section key={campo.id} id={'campo-' + campo.id} style={{ ...cartaoPublico, borderRadius: 16, padding: 18, borderColor: faltando === campo.id ? 'var(--erro)' : undefined }}>
            <h2 style={{ margin: 0, fontSize: 16.5, fontWeight: 500, lineHeight: 1.4 }}>{campo.label}{!campo.obrigatorio && <span style={{ fontWeight: 400, color: 'var(--texto-2)' }}> (opcional)</span>}</h2>
            {campo.descricao && <p style={{ ...APOIO, fontSize: 14.5 }}>{campo.descricao}</p>}
            <div style={{ marginTop: 14 }}><RenderizadorCampo campo={campo} valor={respostas[campo.id]} onChange={v => atualizarResposta(campo.id, v)} /></div>
            {faltando === campo.id && <p role="alert" style={{ margin: '10px 0 0', display: 'flex', gap: 6, fontSize: 14, color: 'var(--erro)' }}><Icon icon={CircleAlert} size={17} style={{ flexShrink: 0 }} />Falta responder esta pergunta.</p>}
          </section>
        ))}

        {erroValidacao && <div role="alert" style={{ ...cartaoPublico, borderRadius: 14, borderColor: 'var(--erro)', display: 'flex', gap: 10, padding: '12px 14px', color: 'var(--erro)', fontSize: 14.5, lineHeight: 1.45 }}><Icon icon={CircleAlert} size={18} style={{ flexShrink: 0, marginTop: 1 }} />{erroValidacao}</div>}
        <Button size="lg" block onClick={enviar} disabled={enviando} style={{ height: 54, fontSize: 16, borderRadius: 14, marginTop: 4 }}>{enviando ? 'Enviando…' : 'Enviar respostas'}</Button>
      </main>
    </CascaPublica>
  )
}

const APOIO: React.CSSProperties = { margin: '6px 0 0', fontSize: 15.5, lineHeight: 1.5, color: 'var(--texto-2)' }

function Recado({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <CascaPublica largura={640}>
      <main style={{ ...cartaoPublico, maxWidth: 440, margin: '0 auto', padding: 24 }}><h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-.02em' }}>{titulo}</h1><p style={APOIO}>{texto}</p></main>
    </CascaPublica>
  )
}
