'use client'

import { useEffect, useRef, useState } from 'react'
import { tokens } from '@/lib/design-tokens'
import { Icon, IconButton } from '@/components/ui'
import { ArrowUp, FileText, PanelLeft, Paperclip, X } from '@/components/icones'
import { trechosDaResposta } from '@/lib/texto-assistente'
import {
  criarConversa, salvarMensagem, atualizarTituloConversa, gerarTituloDaPergunta,
  type Mensagem,
} from '@/lib/ai/assistente'
import { DISCLAIMER_UI } from '@/lib/ai/system-prompt-medico'
import { ehDemo } from '@/lib/demo'

// Modo demonstração: respostas fictícias locais (nada vai para a IA nem para o banco)
function respostaDemo(pergunta: string): string {
  const q = pergunta.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  if (/hipertens|pressao/.test(q)) return 'Na hipertensão arterial, um caminho comum de acompanhamento é:\n\n1. **Confirmar o diagnóstico** com medidas repetidas (consultório, MAPA ou MRPA).\n2. **Mudanças de estilo de vida**: menos sal, atividade física regular, controle de peso e do álcool.\n3. **Tratamento medicamentoso** quando indicado, conforme o risco cardiovascular e as diretrizes vigentes.\n4. **Reavaliar** a pressão e a adesão nas consultas seguintes.\n\n_Exemplo de demonstração: sempre confira as diretrizes atuais e o quadro do paciente._'
  if (/diabet|glicem|hba1c|metformina/.test(q)) return 'Para acompanhamento de diabetes tipo 2, costuma-se observar:\n\n- **HbA1c** a cada 3–6 meses, com meta individualizada.\n- **Função renal** e **perfil lipídico** periódicos.\n- **Exame dos pés** e **fundo de olho** anuais.\n- Reforço de **orientação alimentar** e atividade física.\n\n_Exemplo de demonstração: confira as diretrizes vigentes._'
  if (/atestado|declaracao|relatorio|carta/.test(q)) return 'Segue um modelo simples:\n\n> Atesto, para os devidos fins, que o(a) paciente **[nome]** esteve em consulta médica nesta data, necessitando de afastamento de suas atividades por **[n] dia(s)**, a partir de **[data]**.\n\nCidade, data.\nAssinatura e carimbo do médico.\n\n_Exemplo de demonstração._'
  if (/interac|dose|posologia|medicament/.test(q)) return 'Posso ajudar a revisar doses e interações. Na versão completa, eu confiro a lista de medicamentos do paciente e aponto interações relevantes, ajustes para função renal e alternativas.\n\n_Nesta demonstração, as respostas são exemplos fixos. Sempre confirme em fonte oficial (bula, diretrizes)._'
  return 'Na versão completa, o assistente responde com base em diretrizes clínicas, pode analisar arquivos anexados (exames, laudos) e ajuda a redigir documentos.\n\nAlguns exemplos do que você pode pedir:\n- "Resuma as metas de pressão para um paciente de 65 anos"\n- "Monte um atestado de 2 dias"\n- "Quais exames pedir no check-up anual?"\n\n_Esta é uma resposta de demonstração; nada foi enviado para a IA._'
}

import { primeiroNome } from '@/lib/nome'
type Props = {
  medicoId: string
  clinicaId: string | null
  nomeMedico: string
  conversaAtiva: string | null
  mensagensIniciais: Mensagem[]
  carregandoMensagens: boolean
  sidebarAberta: boolean
  onToggleSidebar: () => void
  onConversaCriada: (id: string) => void
  onTituloAtualizado: () => void
}

type AnexoLocal = {
  tipo: 'image' | 'document'
  media_type: string
  data: string          // base64 puro
  nome: string          // nome do arquivo, pra exibir
  preview?: string      // dataURL pra thumbnail (só imagem)
}

type MsgLocal = {
  papel: 'user' | 'assistant'
  conteudo: string
  anexos?: AnexoLocal[]
}

const SUGESTOES = [
  'Quais as interações da varfarina com anti-inflamatórios?',
  'Dose de amoxicilina para otite média em criança de 4 anos',
  'Diagnóstico diferencial de dor torácica em adulto jovem',
  'Como interpretar um TSH elevado com T4 livre normal?',
]

const MAX_ANEXO_MB = 10
const TIPOS_ACEITOS = 'image/jpeg,image/png,image/gif,image/webp,application/pdf'

export default function ChatAssistente({
  medicoId, clinicaId, nomeMedico, conversaAtiva, mensagensIniciais,
  carregandoMensagens, sidebarAberta, onToggleSidebar, onConversaCriada, onTituloAtualizado,
}: Props) {
  const [mensagens, setMensagens] = useState<MsgLocal[]>([])
  const [input, setInput] = useState('')
  const [anexos, setAnexos] = useState<AnexoLocal[]>([])
  const [streaming, setStreaming] = useState(false)
  const [respostaParcial, setRespostaParcial] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  const conversaIdRef = useRef<string | null>(conversaAtiva)
  const criadaAqui = useRef<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    conversaIdRef.current = conversaAtiva
    // Conversa que acabou de nascer nesta tela: a pergunta já está visível, não apaga
    if (conversaAtiva && conversaAtiva === criadaAqui.current && !mensagensIniciais.length) return
    setMensagens(mensagensIniciais.map(m => ({ papel: m.papel, conteudo: m.conteudo })))
    setRespostaParcial('')
    setErro(null)
    setAnexos([])
  }, [conversaAtiva, mensagensIniciais])

  useEffect(() => {
    if (scrollRef.current && (mensagens.length || respostaParcial)) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [mensagens, respostaParcial])

  function ajustarAltura() {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 220) + 'px'
  }

  async function onArquivoSelecionado(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (!files || files.length === 0) return
    setErro(null)

    for (const file of Array.from(files)) {
      if (file.size > MAX_ANEXO_MB * 1024 * 1024) {
        setErro(`O arquivo ${file.name} passa de ${MAX_ANEXO_MB} MB. Envie uma versão menor.`)
        continue
      }
      const ehImagem = file.type.startsWith('image/')
      const ehPdf = file.type === 'application/pdf'
      if (!ehImagem && !ehPdf) {
        setErro(`O arquivo ${file.name} não pode ser lido aqui. Envie uma imagem ou um PDF.`)
        continue
      }

      const dataUrl: string = await new Promise((resolve, reject) => {
        const r = new FileReader()
        r.onload = () => resolve(r.result as string)
        r.onerror = () => reject(new Error('Falha ao ler arquivo'))
        r.readAsDataURL(file)
      })
      const base64 = dataUrl.split(',')[1] || ''

      setAnexos(prev => [...prev, {
        tipo: ehImagem ? 'image' : 'document',
        media_type: file.type,
        data: base64,
        nome: file.name,
        preview: ehImagem ? dataUrl : undefined,
      }])
    }
    // limpa o input pra poder reanexar o mesmo arquivo
    if (fileRef.current) fileRef.current.value = ''
  }

  function removerAnexo(idx: number) {
    setAnexos(prev => prev.filter((_, i) => i !== idx))
  }

  async function enviar(texto?: string) {
    const pergunta = (texto ?? input).trim()
    if ((!pergunta && anexos.length === 0) || streaming) return

    setErro(null)
    setInput('')
    const anexosEnvio = anexos
    setAnexos([])
    if (inputRef.current) inputRef.current.style.height = 'auto'

    // Demonstração: resposta local "digitada" aos poucos; nada é gravado
    if (ehDemo()) {
      const msgUserDemo: MsgLocal = { papel: 'user', conteudo: pergunta, anexos: anexosEnvio.length > 0 ? anexosEnvio : undefined }
      const comUser: MsgLocal[] = [...mensagens, msgUserDemo]
      setMensagens(comUser); setStreaming(true); setRespostaParcial('')
      const resposta = anexosEnvio.length > 0 && !pergunta
        ? 'Recebi o arquivo. Na versão completa eu leio o conteúdo e destaco os achados principais.\n\n_Demonstração: o arquivo não foi enviado para a IA._'
        : respostaDemo(pergunta)
      await new Promise(r => setTimeout(r, 700))
      for (let i = 0; i < resposta.length; i += 6) {
        setRespostaParcial(resposta.slice(0, i + 6))
        await new Promise(r => setTimeout(r, 18))
      }
      setMensagens([...comUser, { papel: 'assistant', conteudo: resposta }])
      setRespostaParcial(''); setStreaming(false)
      return
    }

    let convId = conversaIdRef.current
    let conversaNova = false
    if (!convId) {
      const nova = await criarConversa(medicoId, clinicaId)
      if (!nova) {
        setErro('Não foi possível iniciar a conversa. Tente de novo.')
        return
      }
      convId = nova.id
      conversaIdRef.current = convId
      criadaAqui.current = convId
      conversaNova = true
    }

    const msgUser: MsgLocal = {
      papel: 'user',
      conteudo: pergunta,
      anexos: anexosEnvio.length > 0 ? anexosEnvio : undefined,
    }
    const novasMensagens: MsgLocal[] = [...mensagens, msgUser]
    setMensagens(novasMensagens)
    setStreaming(true)
    setRespostaParcial('')

    // Salva no banco: anexos não são persistidos (só o texto), nota isso no conteúdo
    const conteudoSalvo = anexosEnvio.length > 0
      ? pergunta + `\n[${anexosEnvio.length} anexo(s): ${anexosEnvio.map(a => a.nome).join(', ')}]`
      : pergunta
    await salvarMensagem({ conversaId: convId, papel: 'user', conteudo: conteudoSalvo })

    if (conversaNova) {
      const tituloBase = pergunta || 'Análise de arquivo'
      await atualizarTituloConversa(convId, gerarTituloDaPergunta(tituloBase))
      onConversaCriada(convId)
    }

    try {
      // Monta payload: anexos só na última mensagem (as antigas vão sem, já foram processadas)
      const payloadMensagens = novasMensagens.map((m, idx) => {
        const ultima = idx === novasMensagens.length - 1
        return {
          papel: m.papel,
          conteudo: m.conteudo,
          anexos: (ultima && m.anexos) ? m.anexos.map(a => ({
            tipo: a.tipo, media_type: a.media_type, data: a.data,
          })) : undefined,
        }
      })

      const res = await fetch('/api/assistente/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensagens: payloadMensagens }),
      })

      if (!res.ok || !res.body) {
        let msgErro = 'Não consegui responder agora. Tente de novo em instantes.'
        try {
          const j = await res.json()
          if (j.erro) msgErro = j.erro
        } catch {}
        setErro(msgErro)
        setStreaming(false)
        return
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let acumulado = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        acumulado += decoder.decode(value, { stream: true })
        setRespostaParcial(acumulado)
      }

      const mensagensFinais: MsgLocal[] = [...novasMensagens, { papel: 'assistant', conteudo: acumulado }]
      setMensagens(mensagensFinais)
      setRespostaParcial('')
      await salvarMensagem({ conversaId: convId, papel: 'assistant', conteudo: acumulado })
      if (conversaNova) onTituloAtualizado()
    } catch (e: any) {
      setErro('Sem conexão com a internet. Confira e tente de novo.')
    } finally {
      setStreaming(false)
    }
  }

  const vazio = mensagens.length === 0 && !streaming && !carregandoMensagens
  const podeEnviar = (input.trim().length > 0 || anexos.length > 0) && !streaming

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, position: 'relative' }}>
      <style dangerouslySetInnerHTML={{ __html: `
        .iac-rolagem { flex: 1; min-height: 0; overflow-y: auto; padding: 28px 24px 16px; display: flex; }
        .iac-coluna { width: 100%; max-width: 720px; margin: 0 auto; }
        .iac-rolagem > .iac-coluna { display: flex; flex-direction: column; gap: 22px; }
        .iac-eu { align-self: flex-end; max-width: 80%; display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
        .iac-eu p { margin: 0; padding: 10px 14px; border-radius: 14px; background: var(--azul-suave); font-size: 14px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
        .iac-resposta { margin: 0; font-size: 14px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; color: var(--texto); }
        .iac-resposta b { font-weight: 600; } .iac-resposta i { font-style: normal; font-size: 13px; color: var(--texto-3); }
        .iac-anexo { display: flex; align-items: center; gap: 8px; min-height: 36px; padding: 2px 4px 2px 10px; border: 1px solid var(--linha); border-radius: 10px; font-size: 13px; background: #fff; }
        .iac-anexo span { max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .iac-vazio { margin: auto 0; padding: 12px 0; } .iac-vazio h2 { margin: 0; font-size: 22px; font-weight: 600; letter-spacing: -.025em; }
        .iac-vazio > p { margin: 6px 0 22px; font-size: 14px; line-height: 1.55; color: var(--texto-2); }
        .iac-vazio button { display: block; width: 100%; min-height: 46px; padding: 10px 0; border: 0; border-top: 1px solid var(--linha); background: none; font: inherit; font-size: 14px; text-align: left; color: var(--texto); cursor: pointer; }
        .iac-vazio button:hover { color: var(--azul-texto); }
        .iac-barra { display: flex; align-items: flex-end; gap: 6px; padding: 6px; border-radius: 14px; border: 1px solid ${tokens.border.default}; background: #fff; }
        .iac-barra:focus-within { border-color: var(--azul); box-shadow: ${tokens.shadow.focusRing}; }
        .iac-barra textarea { flex: 1; min-width: 0; border: 0; outline: 0; box-shadow: none; resize: none; background: none; font: inherit; font-size: 14px; line-height: 1.5; color: var(--texto); padding: 8px 4px; min-height: 36px; max-height: 220px; box-sizing: border-box; }
        .iac-enviar { width: 36px; height: 36px; border: 0; border-radius: 10px; flex-shrink: 0; background: var(--azul); color: #fff; display: grid; place-items: center; cursor: pointer; }
        .iac-enviar:disabled { opacity: .4; cursor: not-allowed; }
        @media (max-width: 760px) { .iac-rolagem { padding: 20px 16px 12px; } .iac-eu { max-width: 90%; } .iac-barra textarea { font-size: 16px; } }
      ` }} />
      {/* Lista de conversas recolhida: botão para reabrir */}
      {!sidebarAberta && (
        <div style={{ padding: '10px 10px 0' }}>
          <IconButton icon={PanelLeft} onClick={onToggleSidebar} aria-label="Mostrar conversas" title="Mostrar conversas" />
        </div>
      )}

      <div ref={scrollRef} className="iac-rolagem">
        <div className="iac-coluna">
          {carregandoMensagens ? (
            <div aria-busy="true" aria-label="Carregando a conversa" style={{ display: 'grid', gap: 12 }}>
              {[40, 120, 40].map((h, i) => <div key={i} className="c360-skel" style={{ height: h, borderRadius: 12 }} />)}
            </div>
          ) : vazio ? (
            <div className="iac-vazio">
              <h2>O que você quer saber{nomeMedico.trim() ? `, ${primeiroNome(nomeMedico)}` : ''}?</h2>
              <p>Pergunte sobre remédios, condutas, exames ou diagnóstico diferencial. Você também pode anexar um exame.</p>
              {SUGESTOES.map(s => <button key={s} type="button" onClick={() => enviar(s)}>{s}</button>)}
            </div>
          ) : (
            <>
              {mensagens.map((m, idx) => <Balao key={idx} papel={m.papel} conteudo={m.conteudo} anexos={m.anexos} />)}
              {streaming && (respostaParcial
                ? <Balao papel="assistant" conteudo={respostaParcial} />
                : <span role="status" style={{ fontSize: 14, color: 'var(--texto-3)' }}>Escrevendo a resposta</span>)}
            </>
          )}
          {erro && <p role="alert" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: 'var(--erro)' }}>{erro}</p>}
        </div>
      </div>

      <div style={{ padding: '8px 16px 14px', flexShrink: 0 }}>
        <div className="iac-coluna">
          {anexos.length > 0 && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              {anexos.map((a, idx) => (
                <div key={idx} className="iac-anexo">
                  {a.preview ? <img src={a.preview} alt="" style={{ width: 26, height: 26, borderRadius: 6, objectFit: 'cover' }} /> : <Icon icon={FileText} size={16} />}
                  <span>{a.nome}</span>
                  <IconButton icon={X} size={28} onClick={() => removerAnexo(idx)} aria-label={`Remover ${a.nome}`} />
                </div>
              ))}
            </div>
          )}
          <div className="iac-barra">
            <input ref={fileRef} type="file" accept={TIPOS_ACEITOS} multiple aria-label="Anexar arquivo" onChange={onArquivoSelecionado} style={{ display: 'none' }} />
            <IconButton icon={Paperclip} size={36} onClick={() => fileRef.current?.click()} disabled={streaming} aria-label="Anexar exame ou imagem" title="Anexar exame ou imagem" style={streaming ? { opacity: 0.45 } : undefined} />
            <textarea
              ref={inputRef}
              aria-label="Sua pergunta"
              value={input}
              onChange={(e) => { setInput(e.target.value); ajustarAltura() }}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar() } }}
              placeholder="Escreva sua pergunta"
              rows={1}
              disabled={streaming}
            />
            <button type="button" className="iac-enviar" onClick={() => enviar()} disabled={!podeEnviar} aria-label="Enviar"><Icon icon={ArrowUp} size={17} /></button>
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--texto-3)', textAlign: 'center', margin: '8px 0 0', lineHeight: 1.45 }}>
            {DISCLAIMER_UI} Ao anexar exames, prefira arquivos sem dados de identificação do paciente.
          </p>
        </div>
      </div>
    </div>
  )
}

function Balao({ papel, conteudo, anexos }: { papel: 'user' | 'assistant'; conteudo: string; anexos?: AnexoLocal[] }) {
  if (papel === 'assistant') return (
    <div className="iac-resposta">
      {trechosDaResposta(conteudo).map((t, i) => t.forte ? <b key={i}>{t.texto}</b> : t.apoio ? <i key={i}>{t.texto}</i> : <span key={i}>{t.texto}</span>)}
    </div>
  )
  return (
    <div className="iac-eu">
      {anexos?.map((a, idx) => a.preview
        ? <img key={idx} src={a.preview} alt={a.nome} style={{ width: 120, height: 120, borderRadius: 10, objectFit: 'cover', border: '1px solid var(--linha)' }} />
        : <div key={idx} className="iac-anexo" style={{ paddingRight: 12 }}><Icon icon={FileText} size={16} /><span>{a.nome}</span></div>)}
      {conteudo && <p>{conteudo}</p>}
    </div>
  )
}
