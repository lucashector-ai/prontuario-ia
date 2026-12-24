'use client'
/** Enviar um formulário ao paciente: escolher qual, criar o link e mandar por WhatsApp, email ou cópia. */
import { useEffect, useState } from 'react'
import { Copy, Mail, MessageCircle } from '@/components/icones'
import { Modal, ModalAcoes, Button } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { ehDemo } from '@/lib/demo'
import { listarTemplatesClinica } from '@/lib/formularios/templates'
import type { Template } from '@/lib/formularios/types'

type Props = {
  clinicaId: string
  medicoId?: string
  paciente: {
    id?: string
    nome: string
    telefone?: string | null
    email?: string | null
  }
  agendamentoId?: string
  /** Formulário já escolhido na lista. */
  templateId?: string
  onFechar: () => void
  onEnviado?: (url: string) => void
}

export default function ModalEnviarFormulario({ clinicaId, medicoId, paciente, agendamentoId, templateId, onFechar, onEnviado }: Props) {
  const [templates, setTemplates] = useState<Template[]>([])
  const [loadingTemplates, setLoadingTemplates] = useState(true)
  const [templateSelecionado, setTemplateSelecionado] = useState<Template | null>(null)
  const [gerando, setGerando] = useState(false)
  const [urlGerada, setUrlGerada] = useState<string | null>(null)

  useEffect(() => {
    (async () => {
      try {
        const lista = ehDemo() ? (await import('@/app/formularios/demo')).TEMPLATES_DEMO : await listarTemplatesClinica(clinicaId)
        setTemplates(lista)
        setTemplateSelecionado(lista.find(t => t.id === templateId) || null)
      } catch { notificar('Os formulários não carregaram. Feche e tente de novo.', 'erro') }
      setLoadingTemplates(false)
    })()
  }, [clinicaId, templateId])

  async function gerarEnvio() {
    if (!templateSelecionado) return
    if (ehDemo()) { setUrlGerada(window.location.origin + '/formulario/clinica-bem-viver/demo?demo=1'); return }
    setGerando(true)
    try {
      const res = await fetch('/api/formularios/enviar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId: templateSelecionado.id,
          clinicaId,
          medicoId,
          pacienteId: paciente.id,
          agendamentoId,
          nomePaciente: paciente.nome,
          telefone: paciente.telefone || undefined,
          email: paciente.email || undefined,
          origem: 'manual',
        }),
      })
      const data = await res.json()
      if (!data.sucesso) {
        notificar(data.erro || 'O link não foi criado. Tente de novo.', 'erro')
        return
      }
      setUrlGerada(data.url)
      if (onEnviado) onEnviado(data.url)
    } catch {
      notificar('Sem conexão com a internet. O link não foi criado.', 'erro')
    } finally {
      setGerando(false)
    }
  }

  const primeiro = paciente.nome.split(' ')[0]
  const mensagem = `Olá, ${primeiro}. Antes da sua consulta, responda este formulário. Ele ajuda no seu atendimento e leva uns 3 minutos:\n\n${urlGerada}\n\nSe tiver dúvida, é só responder esta mensagem.`

  function copiar() {
    navigator.clipboard?.writeText(urlGerada!).then(() => notificar('Link copiado'), () => notificar('O navegador não deixou copiar. Selecione o link e copie.', 'erro'))
  }
  function enviarWhatsApp() {
    if (ehDemo()) { notificar('Demonstração: nenhuma mensagem foi enviada.', 'info'); return }
    const tel = (paciente.telefone || '').replace(/\D/g, '')
    window.open(`https://wa.me/${tel.length <= 11 ? '55' + tel : tel}?text=${encodeURIComponent(mensagem)}`, '_blank')
  }
  function enviarEmail() {
    if (ehDemo()) { notificar('Demonstração: nenhum email foi enviado.', 'info'); return }
    window.location.href = `mailto:${paciente.email}?subject=${encodeURIComponent(`Formulário antes da consulta: ${templateSelecionado?.nome || ''}`)}&body=${encodeURIComponent(mensagem)}`
  }

  if (urlGerada) return (
    <Modal titulo="Link pronto" onClose={onFechar} largura={480}>
      <p style={APOIO}>{templateSelecionado?.nome} para {paciente.nome}. O link vale por 30 dias, e você recebe um aviso quando chegar a resposta.</p>
      <div style={{ margin: '14px 0', padding: '10px 12px', borderRadius: 12, border: '1px solid var(--contorno)', background: 'var(--apagado)', fontSize: 13, wordBreak: 'break-all' }}>{urlGerada}</div>
      <div style={{ display: 'grid', gap: 8 }}>
        {paciente.telefone && <Button size="lg" block icon={MessageCircle} onClick={enviarWhatsApp}>Enviar pelo WhatsApp</Button>}
        <Button variant={paciente.telefone ? 'secondary' : 'primary'} size="lg" block icon={Copy} onClick={copiar}>Copiar link</Button>
        {paciente.email && <Button variant="secondary" size="lg" block icon={Mail} onClick={enviarEmail}>Enviar por email</Button>}
      </div>
    </Modal>
  )

  return (
    <Modal titulo="Enviar formulário" onClose={onFechar} largura={480}>
      <p style={{ ...APOIO, marginBottom: 14 }}>Para {paciente.nome}</p>
      {loadingTemplates ? <div style={{ display: 'grid', gap: 8 }}>{[0, 1, 2].map(i => <div key={i} className="c360-skel" style={{ height: 58, borderRadius: 12 }} />)}</div>
        : !templates.length ? <p style={APOIO}>A clínica ainda não tem formulários. Crie o primeiro em Formulários, no menu.</p> : (
          <div role="radiogroup" aria-label="Formulário" style={{ display: 'grid', gap: 8 }}>{templates.map(t => {
            const ativo = templateSelecionado?.id === t.id, n = Array.isArray(t.campos) ? t.campos.length : 0
            return (
              <button key={t.id} type="button" role="radio" aria-checked={ativo} onClick={() => setTemplateSelecionado(t)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 12, border: `1px solid ${ativo ? 'var(--azul)' : 'var(--contorno)'}`, background: ativo ? 'var(--azul-suave)' : '#fff', font: 'inherit', fontSize: 14, textAlign: 'left', cursor: 'pointer' }}>
                <span aria-hidden style={{ width: 18, height: 18, boxSizing: 'border-box', borderRadius: '50%', flexShrink: 0, border: ativo ? '5px solid var(--azul)' : '1.5px solid rgba(20,30,50,.28)', background: '#fff' }} />
                <span style={{ minWidth: 0 }}><b style={{ fontWeight: 500 }}>{t.nome}</b><span style={{ display: 'block', fontSize: 13, color: 'var(--texto-2)' }}>{n} {n === 1 ? 'pergunta' : 'perguntas'}{t.especialidade ? `, ${t.especialidade}` : ''}</span></span>
              </button>
            )
          })}</div>
        )}
      {templates.length > 0 && <ModalAcoes><Button variant="secondary" onClick={onFechar}>Cancelar</Button><Button onClick={gerarEnvio} disabled={!templateSelecionado || gerando}>{gerando ? 'Criando link…' : 'Criar link'}</Button></ModalAcoes>}
    </Modal>
  )
}

const APOIO: React.CSSProperties = { margin: 0, fontSize: 13.5, lineHeight: 1.5, color: 'var(--texto-2)' }
