'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { tokens } from '@/lib/design-tokens'
import { Button, IconButton } from '@/components/ui'
import { PanelLeftClose, Plus, Trash2 } from '@/components/icones'
import {
  listarConversas, listarMensagens, deletarConversa,
  type Conversa, type Mensagem,
} from '@/lib/ai/assistente'
import ChatAssistente from './ChatAssistente'
import { confirmar } from '@/components/ui/dialogos'
import { avisoDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'

// Modo demonstração: conversas de exemplo (nada vai para o banco)
const horasAtras = (h: number) => new Date(Date.now() - h * 3600e3).toISOString()
const CONVERSAS_DEMO: Conversa[] = [
  { id: 'demo-ia-1', medico_id: MEDICO_DEMO.id, clinica_id: 'demo', titulo: 'Metas de pressão no idoso', criado_em: horasAtras(3), atualizado_em: horasAtras(3) },
  { id: 'demo-ia-2', medico_id: MEDICO_DEMO.id, clinica_id: 'demo', titulo: 'Modelo de atestado', criado_em: horasAtras(28), atualizado_em: horasAtras(28) },
]
const MENSAGENS_DEMO: Record<string, [string, string][]> = {
  'demo-ia-1': [
    ['Quais as metas de pressão para um paciente de 72 anos com hipertensão?', 'Em geral, as diretrizes recomendam individualizar a meta. Para idosos sem fragilidade importante, costuma-se buscar valores abaixo de **140/90 mmHg**, e mais baixos quando bem tolerados.\n\nPontos de atenção:\n- Hipotensão postural e risco de quedas\n- Função renal e interações\n- Adesão ao tratamento\n\n_Exemplo de demonstração: confira as diretrizes vigentes._'],
  ],
  'demo-ia-2': [
    ['Monte um atestado de 2 dias', 'Atesto, para os devidos fins, que o(a) paciente **[nome]** esteve em consulta médica nesta data, necessitando de afastamento de suas atividades por **2 (dois) dias**, a partir de **[data]**.\n\nCidade, data.\nAssinatura e carimbo do médico.'],
  ],
}

type Auth = {
  medicoId: string | null
  clinicaId: string | null
  nome: string
  loading: boolean
}

export default function AssistenteIAPage() {
  const router = useRouter()
  const [auth, setAuth] = useState<Auth>({ medicoId: null, clinicaId: null, nome: '', loading: true })

  const [conversas, setConversas] = useState<Conversa[]>([])
  const [conversaAtiva, setConversaAtiva] = useState<string | null>(null)
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [carregandoMensagens, setCarregandoMensagens] = useState(false)
  const [sidebarAberta, setSidebarAberta] = useState(true)
  const demo = useRef(false)

  useEffect(() => {
    if (ehDemo()) {
      demo.current = true
      if (window.innerWidth < 900) setSidebarAberta(false)
      setAuth({ medicoId: MEDICO_DEMO.id, clinicaId: 'demo', nome: MEDICO_DEMO.nome, loading: false })
      setConversas(CONVERSAS_DEMO)
      return
    }
    try {
      const rawMedico = localStorage.getItem('medico')
      const rawAdmin = localStorage.getItem('clinica_admin')
      let med: any = null
      if (rawMedico) med = JSON.parse(rawMedico)
      else if (rawAdmin) med = JSON.parse(rawAdmin)

      if (!med) {
        router.replace('/login')
        return
      }
      // Em telas estreitas a lista de conversas começa recolhida
      if (window.innerWidth < 900) setSidebarAberta(false)
      setAuth({
        medicoId: med.id,
        clinicaId: med.clinica_id || null,
        nome: med.nome || '',
        loading: false,
      })
      listarConversas(med.id).then(setConversas)
    } catch {
      router.replace('/login')
    }
  }, [router])

  const abrirConversa = useCallback(async (conversaId: string) => {
    setConversaAtiva(conversaId)
    setCarregandoMensagens(true)
    if (demo.current) {
      setMensagens((MENSAGENS_DEMO[conversaId] || []).flatMap(([p, r], i) => [
        { id: conversaId + '-u' + i, conversa_id: conversaId, papel: 'user', conteudo: p, criado_em: '' },
        { id: conversaId + '-a' + i, conversa_id: conversaId, papel: 'assistant', conteudo: r, criado_em: '' },
      ] as Mensagem[]))
      setCarregandoMensagens(false)
      return
    }
    try {
      const msgs = await listarMensagens(conversaId)
      setMensagens(msgs)
    } finally {
      setCarregandoMensagens(false)
    }
  }, [])

  // No celular a lista ocupa a tela: fecha ao escolher
  const recolherNoCelular = () => { if (window.innerWidth < 900) setSidebarAberta(false) }

  function novaConversa() {
    setConversaAtiva(null)
    setMensagens([])
    recolherNoCelular()
  }

  async function handleDeletar(conversaId: string) {
    if (!(await confirmar({ titulo: 'Excluir esta conversa?', mensagem: 'O histórico desta conversa com o assistente será apagado.', confirmar: 'Excluir', perigo: true }))) return
    if (demo.current) {
      setConversas(l => l.filter(c => c.id !== conversaId))
      if (conversaAtiva === conversaId) novaConversa()
      avisoDemo(); return
    }
    await deletarConversa(conversaId)
    if (auth.medicoId) {
      const lista = await listarConversas(auth.medicoId)
      setConversas(lista)
    }
    if (conversaAtiva === conversaId) novaConversa()
  }

  // Callback quando uma conversa nova é criada dentro do chat
  const onConversaCriada = useCallback(async (novaConversaId: string) => {
    setConversaAtiva(novaConversaId)
    if (demo.current) return
    if (auth.medicoId) {
      const lista = await listarConversas(auth.medicoId)
      setConversas(lista)
    }
  }, [auth.medicoId])

  // Callback quando o título muda (primeira pergunta)
  const onTituloAtualizado = useCallback(async () => {
    if (demo.current) return
    if (auth.medicoId) {
      const lista = await listarConversas(auth.medicoId)
      setConversas(lista)
    }
  }, [auth.medicoId])

  if (auth.loading) return <div className="c360-pagina"><div className="c360-skel" aria-label="Carregando" style={{ height: 360, borderRadius: 16 }} /></div>

  return (
    <div className={'ia-grid' + (sidebarAberta ? '' : ' ia-grid--fechada')}>
      <style dangerouslySetInnerHTML={{ __html: `
        .ia-grid { height: 100%; min-height: 480px; box-sizing: border-box; padding: 20px 24px 24px; display: grid; grid-template-columns: 264px minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); gap: 16px; }
        .ia-grid--fechada { grid-template-columns: minmax(0, 1fr); }
        .ia-cartao { background: #fff; border: 1px solid ${tokens.border.default}; border-radius: 16px; min-width: 0; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
        .ia-topo { display: flex; align-items: center; gap: 6px; padding: 12px; }
        .ia-itens { flex: 1; min-height: 0; overflow-y: auto; padding: 0 8px 8px; }
        .ia-item { display: flex; align-items: center; border-radius: 10px; }
        .ia-item:hover { background: var(--passar); } .ia-item[data-ativa] { background: var(--azul-suave); }
        .ia-item > button:first-child { flex: 1; min-width: 0; min-height: 50px; padding: 6px 4px 6px 10px; border: 0; background: none; font: inherit; text-align: left; cursor: pointer; }
        .ia-item b { display: block; font-size: 13.5px; font-weight: 500; color: var(--texto); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .ia-item small { display: block; font-size: 12.5px; color: var(--texto-3); }
        @media (hover: hover) { .ia-item > button + button { opacity: 0; } .ia-item:hover > button + button, .ia-item > button + button:focus-visible, .ia-item[data-ativa] > button + button { opacity: 1; } }
        @media (max-width: 900px) {
          .ia-grid { padding: 16px; gap: 12px; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
          .ia-grid--fechada { grid-template-rows: minmax(0, 1fr); }
          .ia-lista { max-height: 38vh; }
        }
      ` }} />
      {sidebarAberta && (
        <nav className="ia-cartao ia-lista" aria-label="Conversas">
          <div className="ia-topo">
            <Button icon={Plus} variant="secondary" onClick={novaConversa} style={{ flex: 1 }}>Nova conversa</Button>
            <IconButton icon={PanelLeftClose} onClick={() => setSidebarAberta(false)} aria-label="Ocultar conversas" title="Ocultar conversas" />
          </div>
          <div className="ia-itens">
            {conversas.length === 0 && <p style={{ margin: '8px 10px', fontSize: 13, color: 'var(--texto-3)' }}>Suas conversas aparecem aqui.</p>}
            {conversas.map(c => (
              <div key={c.id} className="ia-item" data-ativa={conversaAtiva === c.id || undefined}>
                <button type="button" aria-current={conversaAtiva === c.id || undefined} onClick={() => { abrirConversa(c.id); recolherNoCelular() }}>
                  <b>{c.titulo}</b><small>{quandoConversa(c.atualizado_em || c.criado_em)}</small>
                </button>
                <IconButton icon={Trash2} size={32} title="Excluir conversa" aria-label={`Excluir a conversa ${c.titulo}`} onClick={() => handleDeletar(c.id)} />
              </div>
            ))}
          </div>
        </nav>
      )}

      <div className="ia-cartao">
        <ChatAssistente
          medicoId={auth.medicoId!}
          clinicaId={auth.clinicaId}
          nomeMedico={auth.nome}
          conversaAtiva={conversaAtiva}
          mensagensIniciais={mensagens}
          carregandoMensagens={carregandoMensagens}
          sidebarAberta={sidebarAberta}
          onToggleSidebar={() => setSidebarAberta(v => !v)}
          onConversaCriada={onConversaCriada}
          onTituloAtualizado={onTituloAtualizado}
        />
      </div>
    </div>
  )
}

/** "14:32" (hoje), "ontem", "seg" (últimos 7 dias) ou "22 set". */
function quandoConversa(iso?: string) {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  const hoje = new Date()
  const inicio = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const dias = Math.round((inicio(hoje) - inicio(d)) / 86400000)
  if (dias <= 0) return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  if (dias === 1) return 'ontem'
  if (dias < 7) return d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')
  return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '').replace(' de ', ' ')
}
