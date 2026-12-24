'use client'
/**
 * A consulta dentro do Consultório: ouvir em tela cheia azul, revisar no claro, assinar e
 * liberar o paciente. O andamento fica guardado por atendimento neste navegador, então
 * trocar de tela ou recarregar não perde a consulta.
 */
import { useEffect, useRef, useState } from 'react'
import { ClipboardList, FileText, MessageCircle, Mic, Pause, Play, RotateCcw, Type, UserCheck } from '@/components/icones'
import { AcoesDoCabecalho, Button, Card } from '@/components/ui'
import { OpcaoAzul } from '@/components/azul'
import { confirmar } from '@/components/ui/dialogos'
import { BotaoGerarGuia } from '@/components/tiss/BotaoGerarGuia'
import { BotaoMemed } from '@/components/BotaoMemed'
import ConversaConsulta from '@/components/ia/ConversaConsulta'
import { CartaoErro, CartaoOuvindo, CartaoRevisao, EstilosDaConsulta, Gravando, ModalEscrever, type AbaDaConsulta } from '@/components/consulta/Centro'
import { ExamesEAtestado } from '@/components/consulta/Documentos'
import type { PessoaDaConsulta } from '@/components/consulta/pessoa'
import { ConsultaAzul, mmss, type Momento } from '@/components/consulta/TelasAzuis'
import { useConsulta } from '@/components/consulta/useConsulta'
import { useReceita } from '@/components/consulta/useReceita'

export type SituacaoDaConsulta = { salva: boolean; assinada: boolean; ouvindo: boolean }

export function GravadorConsulta({ chave, medico, paciente, pessoa, abrirLogo, onSituacao, onFinalizar }: {
  chave: string                                    // id do atendimento
  medico: any
  paciente: any | null                             // cadastro, para a receita e o WhatsApp
  pessoa: PessoaDaConsulta | null
  abrirLogo?: boolean                              // acabou de iniciar: vai direto para "está pronta"
  onSituacao?: (s: SituacaoDaConsulta) => void
  onFinalizar: () => void
}) {
  const pacienteId: string | null = paciente?.id || null
  const c = useConsulta({ medicoId: medico?.id, pacienteId, especialidade: medico?.especialidade, chave })
  const receita = useReceita({ medico, paciente: pacienteId ? paciente : null })
  const [tela, setTela] = useState<'pronta' | 'encerrada' | null>(null)
  const [minimizada, setMinimizada] = useState(false)
  const [escrevendo, setEscrevendo] = useState(false), [documentos, setDocumentos] = useState(false)
  const [aba, setAba] = useState<AbaDaConsulta>('prontuario')

  const salva = !!c.consultaId, assinada = c.assinatura === 'assinado', ouvindo = c.estado === 'ouvindo' || c.estado === 'escrevendo'
  useEffect(() => { onSituacao?.({ salva, assinada, ouvindo }) }, [salva, assinada, ouvindo, onSituacao])
  useEffect(() => { if (c.estado === 'ouvindo') { setTela(null); setAba('prontuario') } else setMinimizada(false) }, [c.estado])
  const abriu = useRef(false)
  useEffect(() => { if (abrirLogo && !abriu.current) { abriu.current = true; if (c.estado === 'inicio') setTela('pronta') } }, [abrirLogo, c.estado])

  const momento: Momento | null = c.estado === 'ouvindo' ? (minimizada ? null : 'ouvindo') : c.estado === 'escrevendo' ? 'escrevendo'
    : tela === 'encerrada' ? 'encerrada' : tela === 'pronta' && c.estado === 'inicio' ? 'pronta' : null

  const desistir = async () => {
    if (c.escuta.ouvindo && c.segundos > 3 && !(await confirmar({ titulo: 'Descartar esta gravação?', mensagem: 'O que foi gravado até agora será perdido.', confirmar: 'Descartar', cancelar: 'Continuar', perigo: true }))) return
    c.desistir()
  }
  const gravarDeNovo = async () => {
    if (!assinada && !(await confirmar({ titulo: 'Gravar de novo?', mensagem: 'Um novo prontuário começa do zero. O rascunho de agora continua em Prontuários para assinar.', confirmar: 'Gravar de novo', cancelar: 'Voltar' }))) return
    c.recomecar(); setTela('pronta')
  }
  const assinar = async () => { if (await c.assinar()) { setAba('prontuario'); setTela('encerrada') } }
  const pronto = c.estado === 'pronto' && !!c.prontuario

  return (
    <div className="nc nc-centro">
      <EstilosDaConsulta />
      <AcoesDoCabecalho>
        {c.estado === 'ouvindo' && <>
          <Gravando c={c} tempo={mmss(c.segundos)} />
          <Button variant="secondary" icon={c.escuta.pausado ? Play : Pause} onClick={c.pausar}>{c.escuta.pausado ? 'Continuar' : 'Pausar'}</Button>
          <Button onClick={c.parar}>Encerrar e revisar</Button>
        </>}
        {pronto && !assinada && (c.podeAssinar
          ? <Button icon={FileText} onClick={assinar} disabled={c.assinando}>{c.assinando ? 'Assinando…' : 'Assinar e finalizar'}</Button>
          : c.editado && <Button onClick={() => c.salvar()} disabled={c.salvando}>{c.salvando ? 'Salvando…' : 'Salvar'}</Button>)}
      </AcoesDoCabecalho>

      {c.estado === 'inicio' && (
        <Card padding={24}>
          <h2>Consulta</h2>
          <p className="nc-apoio">A IA ouve a conversa e escreve o prontuário no fim. Você revisa e assina.</p>
          <div className="nc-acoes">
            <Button size="lg" icon={Mic} onClick={() => setTela('pronta')}>Começar consulta</Button>
            <Button size="lg" variant="ghost" icon={Type} onClick={() => setEscrevendo(true)}>Escrever ou colar o texto</Button>
            <Button size="lg" variant="ghost" icon={ClipboardList} aria-expanded={documentos} onClick={() => setDocumentos(d => !d)}>Receita, atestado e exames</Button>
          </div>
          {documentos && <div className="nc-guardado"><BotaoMemed onClick={receita.receitar} /><ExamesEAtestado medico={medico} pacienteId={pacienteId} avulso={receita.avulso} prontuario={null} /></div>}
        </Card>
      )}
      {c.estado === 'ouvindo' && <CartaoOuvindo c={c} onTelaCheia={() => setMinimizada(false)} />}
      {c.estado === 'erro' && <CartaoErro c={c} onGravar={() => { c.recomecar(); setTela('pronta') }} onEscrever={() => setEscrevendo(true)} />}
      {pronto && <>
        <CartaoRevisao key={c.consultaId || 'nova'} c={c} aba={aba} onAba={setAba} medico={medico} pessoa={pessoa} pacienteId={pacienteId} avulso={receita.avulso} telefone={paciente?.telefone} onReceitar={receita.receitar} />
        {c.transcricao.trim() && (
          <Card titulo="Transcrição" acao={<Button size="sm" variant="ghost" icon={RotateCcw} onClick={gravarDeNovo}>Gravar de novo</Button>}>
            <div className="nc-conversa" tabIndex={0} aria-label="Transcrição da consulta"><ConversaConsulta texto={c.transcricao} compacto /></div>
          </Card>
        )}
        {c.consultaId && <div><BotaoGerarGuia consultaId={c.consultaId} size="md" pacienteConvenio={paciente?.convenio} /></div>}
      </>}

      {escrevendo && <ModalEscrever c={c} inicial={c.estado === 'erro' ? c.transcricao : ''} onClose={() => { setTela(null); setEscrevendo(false) }} />}
      {receita.modais}
      <ConsultaAzul momento={momento} c={c} pessoa={pessoa} onEscrever={() => { setTela(null); setEscrevendo(true) }} onFicha={() => setTela(null)}
        onFechar={() => setTela(null)} onVer={() => setMinimizada(true)} onDesistir={desistir}
        encerrada={<>
          <OpcaoAzul principal icone={UserCheck} titulo={pessoa ? `Finalizar e liberar ${pessoa.primeiro}` : 'Finalizar o atendimento'} apoio="Retorno e recado para a recepção" onClick={() => { setTela(null); onFinalizar() }} />
          <OpcaoAzul icone={ClipboardList} titulo="Fazer receita, exames ou atestado" onClick={() => { setTela(null); setAba('receita') }} />
          <OpcaoAzul icone={MessageCircle} titulo="Escrever orientações" apoio={pessoa ? `Para mandar a ${pessoa.primeiro}` : undefined} onClick={() => { setTela(null); setAba('orientacoes') }} />
        </>} />
    </div>
  )
}
