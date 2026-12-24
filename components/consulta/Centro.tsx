'use client'
/** A parte clara da consulta, igual na Nova consulta e no Consultório: conversa em andamento, erro e revisão. */
import { useState } from 'react'
import { CircleAlert, Copy, Download, Maximize2, Mic } from '@/components/icones'
import { Badge, Button, Card, IconButton, Modal, Tabs, Textarea } from '@/components/ui'
import { BotaoMemed } from '@/components/BotaoMemed'
import { ProntuarioCard } from '@/components/ProntuarioCard'
import { confirmar, notificar } from '@/components/ui/dialogos'
import ConversaConsulta from '@/components/ia/ConversaConsulta'
import { registrarAcesso } from '@/lib/auditoria'
import { comRetencao, receitaComAlergia } from '@/lib/consulta/ditos'
import { copiarTexto } from '@/lib/copiar'
import { avisoDemo, ehDemo } from '@/lib/demo'
import { SeloAssinatura, seguirComRascunho } from './assinatura'
import { ExamesEAtestado, Orientacoes } from './Documentos'
import type { PessoaDaConsulta } from './pessoa'
import { PARTES, type Consulta } from './useConsulta'

export type AbaDaConsulta = 'prontuario' | 'receita' | 'exames' | 'orientacoes'

export function CartaoOuvindo({ c, onTelaCheia }: { c: Consulta; onTelaCheia: () => void }) {
  return (
    <Card padding={24}>
      <div className="nc-linha"><h2 style={{ flex: 1 }}>A conversa</h2><Button variant="secondary" size="sm" icon={Maximize2} onClick={onTelaCheia}>Voltar para a tela cheia</Button></div>
      {c.escuta.erro && <p className="nc-erro" role="alert"><CircleAlert size={17} aria-hidden />{c.escuta.erro}</p>}
      {c.transcricao || c.escuta.frase ? <ConversaConsulta texto={c.transcricao} /> : <p className="nc-apoio">Pode conduzir a consulta normalmente. O texto e o prontuário aparecem quando você encerrar.</p>}
    </Card>
  )
}

export function CartaoErro({ c, onGravar, onEscrever }: { c: Consulta; onGravar: () => void; onEscrever: () => void }) {
  const tem = !!c.transcricao.trim()
  return (
    <Card padding={24}>
      <h2>O prontuário não foi escrito</h2>
      <p className="nc-apoio" role="alert">{c.erroMsg}</p>
      {tem && <p className="nc-apoio">O texto da consulta está guardado aqui embaixo. Nada se perdeu.</p>}
      <div className="nc-acoes">
        {tem ? <>
          <Button onClick={() => c.gerar(c.transcricao, c.gravada)}>Tentar de novo</Button>
          <Button variant="secondary" onClick={() => c.usarTexto(c.transcricao)}>Usar o texto sem a IA</Button>
        </> : <Button icon={Mic} onClick={onGravar}>Gravar de novo</Button>}
        <Button variant="ghost" onClick={onEscrever}>Escrever ou colar o texto</Button>
      </div>
      {tem && <div className="nc-guardado"><ConversaConsulta texto={c.transcricao} compacto /></div>}
    </Card>
  )
}

export function ModalEscrever({ c, inicial = '', onClose }: { c: Consulta; inicial?: string; onClose: () => void }) {
  const [texto, setTexto] = useState(inicial)
  return (
    <Modal titulo="Escrever ou colar o texto" onClose={onClose} largura={560} rodape={<>
      <Button variant="secondary" onClick={() => { onClose(); c.usarTexto(texto) }} disabled={!texto.trim()}>Salvar sem a IA</Button>
      <Button onClick={() => { onClose(); c.gerar(texto.trim()) }} disabled={texto.trim().length < 20}>Escrever o prontuário</Button>
    </>}>
      <p className="nc-apoio" style={{ margin: '-4px 0 12px' }}>Conte a consulta do seu jeito ou cole a transcrição de outro aplicativo. A IA organiza cada parte.</p>
      <Textarea aria-label="Texto da consulta" value={texto} onChange={e => setTexto(e.target.value)} placeholder={'Médico: Bom dia, o que trouxe você hoje?\nPaciente: …'} autoFocus style={{ minHeight: 220, fontSize: 14, lineHeight: 1.6 }} />
    </Modal>
  )
}

export function CartaoRevisao({ c, aba, onAba, medico, pessoa, pacienteId, avulso, telefone, nomeModelo, onReceitar }: {
  c: Consulta; aba: AbaDaConsulta; onAba: (a: AbaDaConsulta) => void
  medico: any; pessoa: PessoaDaConsulta | null; pacienteId: string | null; avulso?: any; telefone?: string | null; nomeModelo?: string; onReceitar: (remedios?: string | null) => void
}) {
  const [orientacoes, setOrientacoes] = useState('')
  const p = c.prontuario
  if (!p) return null
  const situacao = c.salvando ? 'Salvando…' : c.falhou ? '' : c.editado ? 'Mudanças por salvar' : c.assinatura === 'rascunho' ? 'Salvo' : ''
  const alergias = pessoa?.alergias || []
  const conflitos = receitaComAlergia(p.receita, alergias)
  const retidos = comRetencao(p.receita)
  const emTexto = conflitos.map(x => `${x.remedio} (alergia a ${x.alergia})`).join('; ')
  const receitar = async () => {
    if (conflitos.length && !(await confirmar({ titulo: 'Remédio com alergia registrada', mensagem: `${pessoa!.primeiro}: ${emTexto}. Confira antes de continuar.`, confirmar: 'Levar mesmo assim', cancelar: 'Voltar e corrigir', perigo: true }))) return
    onReceitar(p.receita)
  }

  const copiar = () => {
    const partes = p.secoes?.length ? p.secoes.map(s => [s.titulo, s.conteudo]) : PARTES.map(x => [x.titulo, p[x.campo] || ''])
    copiarTexto([
      `Prontuário de ${new Date(p.criado_em || Date.now()).toLocaleDateString('pt-BR')}`, medico ? [medico.nome, medico.crm].filter(Boolean).join(', ') : '', '',
      ...partes.flatMap(([t, v]) => [t, v, '']), ...(p.cids?.length ? ['CID', ...p.cids.map(x => `${x.codigo} ${x.descricao}`)] : []),
    ].join('\n'), 'Prontuário copiado')
  }
  const pdf = async () => {
    if (!(await seguirComRascunho(c.assinatura, 'abrir o PDF'))) return
    if (ehDemo()) { avisoDemo('Demonstração: o PDF não é gerado com dados de exemplo.'); return }
    // A aba abre no clique; depois de salvar, o navegador trataria como pop-up
    const win = window.open('', '_blank')
    if (!win) { notificar('O navegador bloqueou a nova janela. Libere pop-ups para este site.', 'erro'); return }
    const id = await c.salvar()
    if (!id) { win.close(); notificar('Salve o prontuário antes de gerar o PDF.', 'erro'); return }
    registrarAcesso({ acao: 'exportou', recurso: 'prontuario', recursoId: id, pacienteId, detalhes: { formato: 'prontuario' } })
    win.location.href = `/api/pdf-prontuario?consulta_id=${id}&medico_id=${c.medicoDaConsulta}`
  }

  return (
    <Card padding={0}>
      <div className="nc-abas">
        <Tabs style={{ marginBottom: 0 }} ativa={aba} onChange={v => onAba(v as AbaDaConsulta)} tabs={[{ id: 'prontuario', label: 'Prontuário' }, { id: 'receita', label: 'Receita' }, { id: 'exames', label: 'Exames e atestado' }, { id: 'orientacoes', label: 'Orientações' }]} />
        <span className="nc-icones">
          <IconButton icon={Copy} title="Copiar o prontuário" aria-label="Copiar o prontuário" onClick={copiar} />
          <IconButton icon={Download} title="Abrir em PDF" aria-label="Abrir em PDF" onClick={pdf} />
        </span>
      </div>
      <div className="nc-situacao">
        {c.consultaId ? <SeloAssinatura assinatura={c.assinatura} em={c.assinadoEm} /> : !c.salvando && <Badge tone="danger" dot>Não foi salvo</Badge>}
        <span aria-live="polite">{situacao}</span>
        {c.assinatura === 'rascunho' && <span>{c.podeAssinar ? 'Confira o texto antes de assinar' : `Só ${medico?.id === c.medicoDaConsulta && medico?.nome ? medico.nome : 'o médico que atendeu'} pode assinar`}</span>}
      </div>
      {c.falhou && <p className="nc-erro" role="alert" style={{ margin: '0 24px' }}><CircleAlert size={17} aria-hidden /><span style={{ flex: 1 }}>{c.falhou}</span><Button size="sm" variant="secondary" onClick={() => c.salvar()} disabled={c.salvando}>Salvar de novo</Button></p>}
      <div className="nc-miolo">
        {aba === 'prontuario' && <ProntuarioCard prontuario={p} nomeModelo={nomeModelo} onEditar={c.editavel ? c.editar : undefined} onEditarSecao={c.editavel ? c.editarSecao : undefined} />}
        {aba === 'receita' && (
          <div style={{ padding: '18px 0', display: 'grid', gap: 14, justifyItems: 'start' }}>
            {!!alergias.length && <p className="nc-antes" style={{ margin: 0, justifySelf: 'stretch' }}><CircleAlert size={18} aria-hidden /><span><b>Alergia a {alergias.join(', ')}.</b> Confira antes de receitar.</span></p>}
            {!!conflitos.length && <p className="nc-erro" role="alert" style={{ margin: 0, padding: 0 }}><CircleAlert size={18} aria-hidden /><span><b>Atenção:</b> {emTexto}.</span></p>}
            {c.editavel ? (
              <label style={{ display: 'grid', gap: 8, justifySelf: 'stretch', fontSize: 14, fontWeight: 600 }}>Remédios ditos na consulta
                <Textarea value={p.receita || ''} onChange={e => c.editar('receita', e.target.value)} rows={4} placeholder={'Um por linha. Ex.: Paracetamol 750 mg: 1 comprimido de 8 em 8 horas, por 3 dias'} style={{ lineHeight: 1.6, fontWeight: 400 }} />
              </label>
            ) : p.receita?.trim() && <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{p.receita}</p>}
            {!!retidos.length && <p className="nc-antes" style={{ margin: 0, justifySelf: 'stretch' }}><CircleAlert size={18} aria-hidden /><span><b>{retidos.join(', ')}: receita com retenção.</b> Na Memed, apague este item e escolha o remédio em “Adicionar à prescrição”. Como texto, ele sai em receita simples e a farmácia pode recusar.</span></p>}
            <p className="nc-apoio" style={{ margin: 0 }}>{p.receita?.trim() ? 'Este texto ainda não é a receita. Confira remédio, dose e uso: ele vai para a Memed, e lá você revisa, assina e envia. Na Memed os itens entram como texto livre, sem aviso de alergia nem de interação. Antibiótico e controlado: escolha o item na busca da Memed.' : 'A receita digital é feita na Memed, com assinatura válida e envio direto ao paciente.'}</p>
            <BotaoMemed onClick={receitar} />
          </div>
        )}
        {/* Fica montado: trocar de aba não apaga a lista de exames nem os dias do atestado */}
        <div hidden={aba !== 'exames'}><ExamesEAtestado medico={medico} pacienteId={pacienteId} avulso={avulso} prontuario={p} assinatura={c.assinatura} /></div>
        {aba === 'orientacoes' && <Orientacoes medico={medico} prontuario={p} telefone={telefone} assinatura={c.assinatura} texto={orientacoes} onTexto={setOrientacoes} />}
      </div>
      {aba === 'prontuario' && !!alergias.length && <p className="nc-antes"><CircleAlert size={18} aria-hidden /><span><b>Antes de prescrever.</b> {pessoa!.primeiro} tem alergia a {alergias.join(', ')}.</span></p>}
    </Card>
  )
}

/** Pontinho, estado e tempo no cabeçalho, com a tela azul recolhida. O tempo não é lido a cada segundo. */
export function Gravando({ c, tempo }: { c: Consulta; tempo: string }) {
  return <span className="nc-gravando"><i data-pausado={c.escuta.pausado || undefined} />{c.escuta.pausado ? 'Pausado' : 'Ouvindo'} <span role="timer" aria-live="off">{tempo}</span></span>
}

export function EstilosDaConsulta() { return <style dangerouslySetInnerHTML={{ __html: CSS }} /> }
const CSS = `
.nc h2 { margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -.01em; }
.nc-centro, .nc-lado, .nc-ficha { display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; min-width: 0; }
.nc-lado:empty { display: none; }
.nc-acoes { display: flex; flex-wrap: wrap; gap: 8px; }
.nc-apoio { margin: 6px 0 16px; font-size: 14px; line-height: 1.55; color: var(--texto-2); }
.nc-linha { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
.nc-abas { display: flex; align-items: center; gap: 8px; padding: 12px 12px 0; min-width: 0; } .nc-abas > .c360-abas { overflow-x: auto; min-width: 0; scrollbar-width: none; }
.nc-icones { margin-left: auto; display: flex; gap: 2px; flex: none; }
.nc-situacao { display: flex; flex-wrap: wrap; gap: 4px 16px; padding: 14px 24px 0; font-size: 13px; color: var(--texto-3); } .nc-situacao > span:empty { display: none; }
.nc-miolo { padding: 0 24px 8px; }
.nc-antes { display: flex; gap: 10px; margin: 0 24px 24px; padding: 12px 14px; border-radius: 12px; background: var(--atencao-fundo); font-size: 13.5px; line-height: 1.5; } .nc-antes svg { flex: none; margin-top: 1px; color: var(--atencao); } .nc-antes b { font-weight: 600; }
.nc-erro { display: flex; align-items: center; gap: 10px; margin: 0 0 16px; padding: 10px 0; font-size: 13.5px; line-height: 1.5; color: var(--erro); } .nc-erro svg { flex: none; }
.nc-guardado { margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--linha); }
.nc-conversa { max-height: 420px; overflow-y: auto; margin-right: -8px; padding-right: 8px; border-radius: 6px; }
.nc-gravando { display: inline-flex; align-items: center; gap: 8px; font-size: 13.5px; font-variant-numeric: tabular-nums; white-space: nowrap; } .nc-gravando i { width: 8px; height: 8px; border-radius: 50%; background: var(--erro-ponto); } .nc-gravando i[data-pausado] { background: var(--texto-3); }
@media (max-width: 640px) { .nc-situacao, .nc-miolo { padding-inline: 16px; } .nc-antes { margin-inline: 16px; } .nc-acoes > button { flex: 1 1 100%; } }
`
