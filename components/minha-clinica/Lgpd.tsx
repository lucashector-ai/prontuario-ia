'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { Download } from '@/components/icones'
import { Button, Field, Input } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { Bloco, EsqueletoConfig, Painel } from '@/components/configuracoes/base'
import { PrivacidadeProntuario } from './PrivacidadeProntuario'
import { avisoDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'

export function Lgpd() {
  const router = useRouter()
  const [medico, setMedico] = useState<any>(null)
  const [exportando, setExportando] = useState(false)
  const [deletando, setDeletando] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState('')

  useEffect(() => {
    if (ehDemo()) { setMedico(MEDICO_DEMO); return }
    const ca_ = localStorage.getItem('clinica_admin')
    const m = ca_ || localStorage.getItem('medico')
    if (!m) { router.push('/login'); return }
    setMedico(JSON.parse(m))
  }, [router])

  const mostrarMsg = (tipo: 'ok'|'erro', texto: string) => {
    notificar(texto, tipo)
  }

  const exportarDados = async () => {
    if (ehDemo()) { avisoDemo('Demonstração: a exportação gera um arquivo com os dados reais da conta.'); return }
    setExportando(true)
    try {
      const [{ data: pacientes }, { data: consultas }, { data: agendamentos }] = await Promise.all([
        supabase.from('pacientes').select('*').eq('medico_id', medico.id),
        supabase.from('consultas').select('*').eq('medico_id', medico.id),
        supabase.from('agendamentos').select('*').eq('medico_id', medico.id),
      ])

      const exportData = {
        exportado_em: new Date().toISOString(),
        medico: { id: medico.id, nome: medico.nome, email: medico.email },
        resumo: {
          total_pacientes: pacientes?.length || 0,
          total_consultas: consultas?.length || 0,
          total_agendamentos: agendamentos?.length || 0,
        },
        pacientes: pacientes || [],
        consultas: (consultas || []).map((c: any) => ({
          id: c.id,
          data: c.criado_em,
          paciente_id: c.paciente_id,
          diagnostico: c.diagnostico_principal,
          cids: c.cids,
        })),
        agendamentos: agendamentos || [],
      }

      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `media-dados-${new Date().toISOString().split('T')[0]}.json`
      a.click()
      mostrarMsg('ok', 'Arquivo com os seus dados baixado')
    } catch {
      mostrarMsg('erro', 'Não foi possível exportar. Confira a conexão e tente de novo.')
    }
    setExportando(false)
  }

  const deletarConta = async () => {
    if (ehDemo()) { avisoDemo(); return }
    if (confirmDelete !== medico?.email) {
      mostrarMsg('erro', 'O e-mail digitado não é o da sua conta. Confira e tente de novo.')
      return
    }
    setDeletando(true)
    try {
      // Quem apaga é o servidor, que confere a sessão e só mexe na conta de quem pediu
      const r = await fetch('/api/minha-conta', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: confirmDelete }) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { mostrarMsg('erro', d.error || 'A conta não foi excluída. Tente de novo.'); setDeletando(false); return }
      localStorage.clear()
      router.push('/cadastro')
    } catch {
      mostrarMsg('erro', 'A conta não foi excluída. Confira a conexão e tente de novo.')
      setDeletando(false)
    }
  }

  const direitos = [
    { titulo: 'Acesso', desc: 'Veja todos os dados armazenados sobre você' },
    { titulo: 'Portabilidade', desc: 'Leve seus dados para outro sistema' },
    { titulo: 'Correção', desc: 'Ajuste dados incorretos no seu perfil' },
    { titulo: 'Eliminação', desc: 'Exclua sua conta de vez' },
  ]
  const consentimentos = [
    { label: 'Armazenamento de prontuários médicos', desc: 'Essencial para o funcionamento da plataforma', obrig: true },
    { label: 'Transcrição de consultas com IA', desc: 'Áudios processados pela Deepgram e Anthropic', obrig: true },
    { label: 'Envio de mensagens pelo WhatsApp', desc: 'Envio pelo WhatsApp oficial (Meta)', obrig: false },
    { label: 'Análise de métricas e relatórios', desc: 'Dados agregados para os relatórios', obrig: false },
  ]
  const confere = !!medico && confirmDelete === medico.email

  return (
    <Painel titulo="Privacidade e LGPD" descricao="Seus dados, o que você autorizou e quem pode ver cada coisa.">
      {!medico ? <EsqueletoConfig /> : <>
        <PrivacidadeProntuario />

        <Bloco titulo="Seus direitos" descricao="O que a lei garante a você.">
          <div className="cfg-duas">
            {direitos.map(d => <div key={d.titulo} style={{ fontSize: 13.5 }}><b style={{ fontWeight: 500 }}>{d.titulo}</b><p className="cfg-apoio">{d.desc}</p></div>)}
          </div>
        </Bloco>

        <Bloco titulo="O que você autorizou" descricao="Consentimentos dados no cadastro.">
          <div className="cfg-lista">
            {consentimentos.map(c => (
              <div key={c.label} className="cfg-linha">
                <span className="corpo"><span className="nome">{c.label}</span><small>{c.desc}</small></span>
                <span>{c.obrig ? 'Obrigatório' : 'Autorizado'}</span>
              </div>
            ))}
          </div>
        </Bloco>

        <Bloco titulo="Exportar meus dados" descricao="Um arquivo JSON com todos os seus pacientes, consultas e agendamentos. Serve para mudar de sistema ou guardar uma cópia.">
          <div><Button variant="secondary" icon={Download} onClick={exportarDados} disabled={exportando}>{exportando ? 'Exportando' : 'Exportar meus dados'}</Button></div>
        </Bloco>

        <Bloco titulo="Excluir minha conta" descricao={<>Apaga de vez <b style={{ fontWeight: 600, color: 'var(--texto)' }}>todos os dados</b>: pacientes, consultas, agendamentos e configurações. Não há como recuperar.</>}>
          <Field label={`Digite ${medico.email} para confirmar`} style={{ maxWidth: 352 }}>
            <Input aria-label="E-mail para confirmar a exclusão" value={confirmDelete} onChange={e => setConfirmDelete(e.target.value)} placeholder="seu@email.com" autoComplete="off" />
          </Field>
          <div><Button variant={confere ? 'dangerSolid' : 'danger'} onClick={deletarConta} disabled={deletando || !confere}>{deletando ? 'Excluindo' : 'Excluir minha conta'}</Button></div>
        </Bloco>
      </>}
    </Painel>
  )
}
