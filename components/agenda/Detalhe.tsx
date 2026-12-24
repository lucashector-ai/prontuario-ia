'use client'
/** Detalhe do horário: quem é, situação e o que fazer. Fica na coluna de apoio ou em gaveta. */
import { Check, CheckCircle2, Mic, Trash2, TriangleAlert, Video, X } from '@/components/icones'
import { Avatar, Badge, Button, Icon } from '@/components/ui'
import type { BadgeTone } from '@/components/ui'
import type { RiscoFalta } from '@/lib/agenda/riscoFalta'
import { normalizarConvenio } from '@/lib/convenios'
import { diaDaSemana, fimDe, fmtHora, nomeDe, textoDeConfirmacao } from './comum'

export function Detalhe({ ag, situacao, profissional, procedimento, local, risco, preEnviado, enviandoPre, onFicha, onIniciar, onRemarcar, onMensagem, onStatus, onRealizada, onPre, onExcluir }: {
  ag: any
  situacao: { texto: string; tom: BadgeTone }
  profissional: string
  procedimento?: string
  local?: string
  risco?: RiscoFalta
  preEnviado: boolean
  enviandoPre: boolean
  onFicha: () => void
  onIniciar: () => void
  onRemarcar: () => void
  onMensagem: () => void
  onStatus: (s: 'confirmado' | 'faltou' | 'cancelado') => void
  onRealizada: () => void
  onPre: () => void
  onExcluir: () => void
}) {
  const ini = new Date(ag.data_hora), nome = nomeDe(ag)
  const encerrada = ag.status === 'realizado' || ag.status === 'faltou'
  const confirmacao = textoDeConfirmacao(ag)
  const linhas: [string, React.ReactNode][] = [
    ['Situação', <Badge key="s" tone={situacao.tom} dot>{situacao.texto}</Badge>],
    ['Profissional', profissional], ['Local', ag.meet_link ? 'Online' : local], ['Procedimento', procedimento],
    ['Convênio', ag.pacientes && 'convenio' in ag.pacientes ? normalizarConvenio(ag.pacientes.convenio) : ''], ['Telefone', ag.pacientes?.telefone],
  ]
  return (
    <div className="ag-detalhe">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Avatar nome={nome} size={40} />
        <div style={{ minWidth: 0 }}>
          {ag.paciente_id ? <button type="button" className="nome" onClick={onFicha} title="Abrir ficha do paciente">{nome}</button> : <div className="nome">{nome}</div>}
          <div style={{ color: 'var(--texto-2)' }}>{diaDaSemana(ini)}, {ini.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, {fmtHora(ini)} a {fmtHora(fimDe(ag))}</div>
        </div>
      </div>

      <dl aria-live="polite">{linhas.filter(([, v]) => v).map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{v}</dd></div>)}</dl>

      {(ag.motivo || ag.observacoes || confirmacao) && (
        <div className="nota">
          {ag.motivo && <p>{ag.motivo}</p>}
          {ag.observacoes && <p style={{ whiteSpace: 'pre-wrap' }}>{ag.observacoes}</p>}
          {confirmacao && <p>{confirmacao}</p>}
        </div>
      )}

      {risco && risco.nivel !== 'baixo' && (
        <div className="risco" data-alto={risco.nivel === 'alto' || undefined}>
          <TriangleAlert size={17} aria-hidden />
          <div><b>{risco.nivel === 'alto' ? 'Risco alto de falta' : 'Risco médio de falta'}</b>{risco.motivos.join('. ')}.{risco.nivel === 'alto' && ' Vale confirmar por telefone.'}</div>
        </div>
      )}

      <div className="acoes">
        <Button icon={Mic} block onClick={onIniciar}>Iniciar consulta</Button>
        {ag.meet_link && <Button variant="secondary" icon={Video} block onClick={() => window.open(ag.meet_link, '_blank')}>Abrir sala de vídeo</Button>}
        <div className="par">
          <Button variant="secondary" onClick={onRemarcar}>Remarcar</Button>
          <Button variant="secondary" onClick={onMensagem}>Mensagem</Button>
        </div>
      </div>

      {ag.paciente_id && (
        <div className="linha">
          <div style={{ flex: 1, minWidth: 0 }}><b>Pré-atendimento</b><span>{preEnviado ? 'Perguntas enviadas pelo WhatsApp' : 'A Sofia faz perguntas pelo WhatsApp antes da consulta'}</span></div>
          {preEnviado ? <Icon icon={CheckCircle2} size={18} color="var(--ok)" /> : <Button variant="secondary" size="sm" disabled={enviandoPre} onClick={onPre}>{enviandoPre ? 'Enviando…' : 'Enviar'}</Button>}
        </div>
      )}

      {(ag.status !== 'confirmado' || !encerrada) && (
        <div className="marcar" role="group" aria-label="Mudar situação">
          <div className="ag-rotulo">Mudar situação</div>
          <div>
            {ag.status !== 'confirmado' && <Button variant="secondary" size="sm" icon={Check} onClick={() => onStatus('confirmado')}>Confirmada</Button>}
            {!encerrada && ag.status !== 'cancelado' && <Button variant="secondary" size="sm" icon={CheckCircle2} onClick={onRealizada}>Concluída</Button>}
            {!encerrada && ag.status !== 'cancelado' && <Button variant="secondary" size="sm" icon={X} onClick={() => onStatus('faltou')}>Faltou</Button>}
          </div>
        </div>
      )}

      <div className="fim">
        {ag.status !== 'cancelado' && ag.status !== 'realizado' && <Button variant="danger" size="sm" style={{ flex: 1 }} onClick={() => onStatus('cancelado')}>Cancelar consulta</Button>}
        <Button variant="danger" size="sm" icon={Trash2} style={{ flex: 1 }} onClick={onExcluir}>Excluir</Button>
      </div>
    </div>
  )
}

export const CSS_DETALHE = `
.ag-detalhe { display: flex; flex-direction: column; gap: 20px; font-size: 13.5px; }
.ag-detalhe .nome { border: 0; background: none; padding: 0; font: inherit; font-size: 15px; font-weight: 600; letter-spacing: -.02em; line-height: 1.3; color: var(--texto); text-align: left; } .ag-detalhe button.nome { cursor: pointer; border-radius: 6px; } .ag-detalhe button.nome:hover { text-decoration: underline; text-underline-offset: 3px; }
.ag-detalhe dl { margin: 0; display: flex; flex-direction: column; gap: 12px; } .ag-detalhe dl > div { display: flex; align-items: center; justify-content: space-between; gap: 12px; } .ag-detalhe dt { color: var(--texto-3); } .ag-detalhe dd { margin: 0; font-weight: 500; text-align: right; min-width: 0; overflow-wrap: anywhere; }
.ag-detalhe .nota { border-top: 1px solid var(--linha); padding-top: 16px; color: var(--texto-2); display: grid; gap: 8px; } .ag-detalhe .nota p { margin: 0; overflow-wrap: anywhere; }
.ag-detalhe .risco { display: flex; gap: 10px; padding: 12px; border-radius: 10px; background: var(--atencao-fundo); color: var(--texto-2); font-size: 13px; } .ag-detalhe .risco svg { color: var(--atencao); margin-top: 1px; } .ag-detalhe .risco b { display: block; font-weight: 600; color: var(--texto); }
.ag-detalhe .risco[data-alto] { background: var(--status-danger-bg); } .ag-detalhe .risco[data-alto] svg { color: var(--erro); }
.ag-detalhe .acoes { display: grid; gap: 8px; } .ag-detalhe .par, .ag-detalhe .fim { display: flex; gap: 8px; } .ag-detalhe .par > button { flex: 1; }
.ag-detalhe .linha { display: flex; align-items: center; gap: 12px; border-top: 1px solid var(--linha); padding-top: 16px; } .ag-detalhe .linha b { display: block; font-weight: 500; } .ag-detalhe .linha span { font-size: 12.5px; color: var(--texto-3); }
.ag-detalhe .marcar > div:last-child { display: flex; flex-wrap: wrap; gap: 6px; } .ag-detalhe .fim { border-top: 1px solid var(--linha); padding-top: 16px; }
`
