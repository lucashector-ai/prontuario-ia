'use client'
/** Papéis da consulta: pedido de exames, atestado e orientações para o paciente. */
import { useState } from 'react'
import { log } from '@/lib/logger'
import { Copy, FileText, MessageCircle, Printer, RefreshCw } from '@/components/icones'
import { Badge, Button, IconButton, Input, Textarea } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { abrirDocumentoHtml } from '@/lib/abrir-html'
import { copiarTexto } from '@/lib/copiar'
import { avisoDemo, ehDemo } from '@/lib/demo'
import { seguirComRascunho, type Assinatura } from './assinatura'
import type { Prontuario } from './useConsulta'

type Base = { medico: any; pacienteId: string | null; avulso?: any; prontuario: Prontuario | null }

/** Com o 55 do Brasil. O DDD 55 (Santa Maria, RS) não é o código do país: aí são só 10 ou 11 números. */
const comDdi = (n: string) => n.length >= 12 && n.startsWith('55') ? n : '55' + n

async function abrirDocumento(rota: string, corpo: any) {
  if (ehDemo()) { avisoDemo('Demonstração: o documento não é gerado nem gravado.'); return }
  await abrirDocumentoHtml(rota, corpo)
}

export function ExamesEAtestado({ medico, pacienteId, avulso, prontuario, assinatura }: Base & { assinatura?: Assinatura }) {
  // O pedido leva a avaliação da consulta: com o prontuário em rascunho, confirma antes
  const imprimir = async (rota: string, corpo: any) => { if (await seguirComRascunho(assinatura, 'imprimir o documento')) abrirDocumento(rota, corpo) }
  const [exames, setExames] = useState<any>(null)
  const [gerando, setGerando] = useState(false)
  // O que o médico falou na consulta entra preenchido; ele confere e imprime
  const ditos = prontuario?.ditos, diasDitos = ditos?.atestado_dias || null, examesDitos = ditos?.exames || []
  const [digitados, setDigitados] = useState(examesDitos.join('\n'))
  const [dias, setDias] = useState(String(diasDitos || 1))   // texto: dá para apagar e digitar outro número
  const diasOk = Math.max(1, Math.min(90, Math.round(Number(dias)) || 1))
  const [comCid, setComCid] = useState(false)
  const [noPortal, setNoPortal] = useState(true)   // os documentos aparecem no portal do paciente
  const cid = prontuario?.cids?.[0]?.codigo || ''
  const temPaciente = !!pacienteId || !!avulso?.nome
  const quem = { paciente_id: pacienteId, paciente_avulso: pacienteId ? null : avulso, medico_id: medico?.id, liberar_portal: noPortal && !!pacienteId }

  const sugerir = async () => {
    if (!prontuario) return
    if (ehDemo()) {
      setExames({ exames: [{ nome: 'Hemograma completo', indicacao: 'Avaliação geral', urgencia: 'rotina' }, { nome: 'Glicemia de jejum', indicacao: 'Rastreamento', urgencia: 'rotina' }], observacoes: 'Exemplo da demonstração.' })
      return
    }
    setGerando(true)
    try {
      const r = await fetch('/api/documentos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo: 'exames', prontuario, medico }) })
      const d = await r.json()
      if (!d.exames) throw new Error(d.error)
      setExames(d)
      if (!d.exames.length) notificar('A IA não encontrou exames para pedir nesta consulta. Você pode digitar abaixo.', 'info')
    } catch (e) { log.error(e); notificar('A IA não conseguiu sugerir exames agora. Digite os exames ou tente de novo.', 'erro') }
    finally { setGerando(false) }
  }
  const lista: any[] = exames?.exames || []

  return (
    <div className="dc">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <section>
        <h3>Pedido de exames</h3>
        {lista.length > 0 ? <>
          <ul>{lista.map((e, i) => <li key={i}><div><b>{e.nome}</b>{e.indicacao && <span>{e.indicacao}</span>}</div>{e.urgencia && <Badge tone={e.urgencia === 'urgente' ? 'danger' : 'neutral'} dot>{e.urgencia[0].toUpperCase() + e.urgencia.slice(1)}</Badge>}</li>)}</ul>
          <p>Lista sugerida pela IA. Confira antes de imprimir.</p>
        </> : (
          <Textarea aria-label="Exames, um por linha" value={digitados} onChange={e => setDigitados(e.target.value)} placeholder="Um exame por linha. Ex.: Hemograma completo" rows={3} />
        )}
        {!lista.length && !!examesDitos.length && <p>Exames pedidos na conversa. Confira antes de imprimir.</p>}
        <div className="dc-acoes">
          <Button variant="secondary" icon={Printer} disabled={!lista.length && !digitados.trim()}
            onClick={() => imprimir('/api/pdf-pedido-exames', { ...quem, exames: lista.length ? lista : digitados, indicacao_clinica: prontuario?.avaliacao || '', observacoes: exames?.observacoes || '' })}>Imprimir pedido</Button>
          {lista.length ? <Button variant="ghost" onClick={() => setExames(null)}>Escrever outra lista</Button>
            : prontuario && <Button variant="ghost" onClick={sugerir} disabled={gerando}>{gerando ? 'Lendo a consulta…' : 'Sugerir pela consulta'}</Button>}
        </div>
      </section>
      <section>
        <h3>Atestado</h3>
        <label className="dc-dias"><span>Dias de afastamento</span><Input type="number" min={1} max={90} value={dias} onChange={e => setDias(e.target.value)} onBlur={() => setDias(String(diasOk))} style={{ width: 80 }} /></label>
        {diasDitos && <p>Você falou em {diasDitos} {diasDitos === 1 ? 'dia' : 'dias'} de atestado na consulta. Confira antes de imprimir.</p>}
        {cid && <label className="dc-marca"><input type="checkbox" checked={comCid} onChange={e => setComCid(e.target.checked)} />Incluir o CID {cid} (o paciente autorizou)</label>}
        <div className="dc-acoes">
          <Button variant="secondary" icon={Printer} disabled={!temPaciente || !medico} onClick={() => imprimir('/api/pdf-atestado', { ...quem, dias: diasOk, cid, incluir_cid: comCid && !!cid })}>Imprimir atestado</Button>
          {!temPaciente && <span>Escolha o paciente para fazer o atestado.</span>}
        </div>
      </section>
      {pacienteId && <section><label className="dc-marca"><input type="checkbox" checked={noPortal} onChange={e => setNoPortal(e.target.checked)} />Deixar o atestado e o pedido de exames no portal do paciente</label></section>}
    </div>
  )
}

/** Resumo em linguagem simples, para copiar ou mandar pelo WhatsApp. */
export function Orientacoes({ medico, prontuario, telefone, assinatura, texto, onTexto }: {
  medico: any; prontuario: Prontuario; telefone?: string | null; assinatura: Assinatura; texto: string; onTexto: (t: string) => void
}) {
  const [gerando, setGerando] = useState(false), [enviando, setEnviando] = useState(false)
  const gerar = async () => {
    if (ehDemo()) { onTexto('Olá! Resumo da sua consulta de hoje: ' + (prontuario.avaliacao || '') + ' O que fazer: ' + (prontuario.plano || '') + ' Qualquer dúvida, fale com a clínica.'); return }
    setGerando(true)
    try {
      const r = await fetch('/api/resumo-paciente', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prontuario, medico }) })
      const d = await r.json()
      if (!d.resumo) throw new Error(d.error)
      onTexto(d.resumo)
    } catch (e) { log.error(e); notificar('A IA não conseguiu escrever o resumo agora. Tente de novo em instantes.', 'erro') }
    finally { setGerando(false) }
  }
  const enviar = async () => {
    if (!telefone) { notificar('Este paciente não tem telefone no cadastro.', 'erro'); return }
    if (!(await seguirComRascunho(assinatura, 'enviar as orientações ao paciente'))) return
    if (ehDemo()) { avisoDemo('Demonstração: nenhuma mensagem foi enviada.'); return }
    const n = telefone.replace(/\D/g, '')
    setEnviando(true)
    try {
      const r = await fetch('/api/whatsapp/enviar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ telefone: comDdi(n), texto, medico_id: medico?.id }) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok || d.error) throw new Error()
      notificar('Orientações enviadas pelo WhatsApp')
    } catch { notificar('A mensagem não foi enviada. Confira se o WhatsApp da clínica está conectado e tente de novo.', 'erro') }
    finally { setEnviando(false) }
  }
  return (
    <div className="dc">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <section>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <h3 style={{ flex: 1 }}>Orientações para o paciente</h3>
          {texto && <><IconButton icon={Copy} aria-label="Copiar" title="Copiar" onClick={() => copiarTexto(texto, 'Orientações copiadas')} /><IconButton icon={RefreshCw} aria-label="Escrever de novo" title="Escrever de novo" onClick={gerar} disabled={gerando} /></>}
        </div>
        {texto ? <>
          <Textarea aria-label="Orientações para o paciente" value={texto} onChange={e => onTexto(e.target.value)} rows={9} style={{ lineHeight: 1.6 }} />
          <div className="dc-acoes"><Button variant="secondary" icon={MessageCircle} onClick={enviar} disabled={enviando || !texto.trim()}>{enviando ? 'Enviando…' : 'Enviar por WhatsApp'}</Button></div>
        </> : <>
          <p>A IA explica a consulta em palavras simples. Você confere e muda o que quiser antes de enviar.</p>
          <div className="dc-acoes"><Button variant="secondary" icon={FileText} onClick={gerar} disabled={gerando}>{gerando ? 'Escrevendo…' : 'Escrever orientações'}</Button></div>
        </>}
      </section>
    </div>
  )
}

const CSS = `
.dc section { padding: 18px 0; border-bottom: 1px solid var(--linha); display: grid; grid-template-columns: minmax(0,1fr); gap: 12px; justify-items: stretch; }
.dc section:last-child { border-bottom: 0; }
.dc h3 { margin: 0; font-size: 14px; font-weight: 600; } .dc p, .dc-acoes > span { margin: 0; font-size: 13.5px; line-height: 1.5; color: var(--texto-3); }
.dc ul { list-style: none; margin: 0; padding: 0; } .dc li { display: flex; gap: 12px; align-items: flex-start; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid var(--linha); font-size: 14px; }
.dc li b { font-weight: 500; } .dc li div > span { display: block; font-size: 13px; color: var(--texto-3); }
.dc-acoes { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dc-marca { display: flex; align-items: flex-start; gap: 10px; font-size: 14px; line-height: 1.4; cursor: pointer; } .dc-marca input { width: 16px; height: 16px; margin: 1px 0 0; flex: none; accent-color: var(--azul); }
.dc-dias { display: flex; align-items: center; gap: 12px; font-size: 14px; }
`
