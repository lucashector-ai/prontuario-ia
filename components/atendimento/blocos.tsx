'use client'
/**
 * Blocos da Central de atendimento usados em mais de uma aba (Recepção, Agora, Saídas).
 * As classes `atd-*` ficam em app/atendimento/layout.tsx.
 */
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarPlus, Check, MessageCircle } from '@/components/icones'
import { tokens as T } from '@/lib/design-tokens'
import { Badge, Button, Card, type BadgeTone } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { abrirFicha, ehDemo, resolverSaida, whatsappRetorno, type Config, type Fila, type Saida } from '@/lib/atendimento/cliente'
import { minutosDesde } from '@/lib/atendimento/comum'
import { SenhaChip, esperaTexto, horaCurta } from '@/components/atendimento/partes'

export const linha: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, padding: '10px 20px', borderTop: `1px solid ${T.border.muted}` }
export const cabecalho: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', minHeight: 54, boxSizing: 'border-box', padding: '10px 20px' }
export const tituloCard: React.CSSProperties = { margin: 0, fontSize: 15, fontWeight: 600, letterSpacing: '-.011em' }

/** Faixa das salas: em que sala cada médico está, se está livre e quantos esperam por ele. */
export function MedicosAgora({ fila, config, agora }: { fila: Fila; config: Config | null; agora: number }) {
  return (
    <Card padding={0} role="list" aria-label="Salas e médicos agora" className="atd-salas">
      {fila.medicos.map(m => {
        const meus = fila.atendimentos.filter(a => a.medico_id === m.id)
        const atual = meus.find(a => a.status === 'em_atendimento') || meus.find(a => a.status === 'chamado')
        const naFila = meus.filter(a => a.status === 'aguardando').length
        const salaDele = config?.consultorios.find(c => c.id === (atual?.consultorio_id || m.consultorio_id)), sala = salaDele?.nome
        const min = atual?.status === 'em_atendimento' && atual.inicio_em ? minutosDesde(atual.inicio_em, agora) : null
        const [texto, tom]: [string, BadgeTone] = atual?.status === 'em_atendimento' ? ['Ocupado', 'info'] : atual ? [atual.senha ? `Chamando ${atual.senha}` : 'Chamando', 'info'] : config && m.consultorio_id && !salaDele?.ativo ? ['Fechada', 'neutral'] : ['Livre', 'success']   // fechada: a sala dele foi desativada
        return (
          <div key={m.id} role="listitem" className="atd-sala">
            <div className="atd-entre"><span className="atd-nome">{sala || (config?.consultorios.length ? 'Sem sala' : m.nome)}</span><Badge tone={tom} dot>{texto}</Badge></div>
            <div className="atd-apoio">{[sala || config?.consultorios.length ? m.nome : null, naFila ? `${naFila} na fila` : null, min !== null ? `há ${min < 1 ? 'menos de 1 min' : esperaTexto(min)}` : null].filter(Boolean).join(', ')}</div>
          </div>
        )
      })}
    </Card>
  )
}

const ROTULO_ITEM: Record<string, string> = {
  retorno: 'Agendar retorno', exames: 'Entregar pedido de exames', receita: 'Entregar receita', atestado: 'Entregar atestado',
  procedimento: 'Agendar procedimento', encaminhamento: 'Entregar encaminhamento',
}
const diaMes = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })

/** Quem acabou de sair do consultório com algo para a recepção resolver (retorno, exames, recados). */
export function SaindoDoConsultorio({ saidas, onMudou }: { saidas: Saida[]; onMudou: () => void }) {
  const router = useRouter()
  const [destaque, setDestaque] = useState<string | null>(null)
  const [enviando, setEnviando] = useState<string | null>(null)
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('saida')
    if (!id) return
    setDestaque(id)
    const t = setTimeout(() => document.getElementById('saida-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 200)
    return () => clearTimeout(t)
  }, [])

  const agendar = (s: Saida) => {
    const q = new URLSearchParams({ novo: '1', paciente_id: s.paciente_id || '', medico_id: s.medico_id || '', tipo: 'retorno', ...(s.retorno?.data_prevista ? { data: s.retorno.data_prevista } : {}),
      motivo: s.retorno?.motivo ? `Retorno: ${s.retorno.motivo}` : 'Retorno', ...(ehDemo() ? { demo: '1' } : {}) })
    router.push('/agenda?' + q)
  }
  const whatsapp = async (s: Saida) => {
    setEnviando(s.id)
    try { await whatsappRetorno(s.id); notificar('Mensagem enviada. A Sofia continua a conversa e oferece horários.') }
    catch (e: any) { notificar(e.message, 'erro') } finally { setEnviando(null) }
  }
  const concluir = async (s: Saida) => {
    const retornoPendente = (s.saida_itens || []).includes('retorno') && !(s.retorno?.status === 'agendado' || s.retorno?.agendamento_id)
    if (retornoPendente && !(await confirmar({ titulo: 'Concluir sem agendar o retorno?', mensagem: `O médico pediu retorno para ${s.paciente?.nome?.split(' ')[0] || 'o paciente'}. O pedido continua em Retornos para você agendar depois.`, confirmar: 'Concluir mesmo assim' }))) return
    try { await resolverSaida(s.id); notificar('Saída concluída'); onMudou() } catch (e: any) { notificar(e.message, 'erro') }
  }

  return (
    <Card padding={0} style={{ overflow: 'hidden' }}>
      <div style={cabecalho}>
        <h2 style={tituloCard}>Saindo do consultório <span className="atd-conta">{saidas.length}</span></h2>
        <span className="atd-apoio">Resolva antes de o paciente ir embora</span>
      </div>
      {saidas.map(s => {
        const agendado = s.retorno?.status === 'agendado' || !!s.retorno?.agendamento_id
        const pedeRetorno = (s.saida_itens || []).includes('retorno') && !agendado
        return (
          <div key={s.id} id={'saida-' + s.id} style={{ ...linha, alignItems: 'flex-start', flexWrap: 'wrap', padding: '14px 20px', background: destaque === s.id ? 'var(--azul-suave)' : undefined }}>
            <SenhaChip senha={s.senha} />
            <div style={{ flex: '1 1 260px', minWidth: 0 }}>
              <div className="atd-nome"><NomePaciente id={s.paciente_id} nome={s.paciente?.nome} /></div>
              <div className="atd-apoio">{s.medico?.nome}, saiu às {horaCurta(s.fim_em)}</div>
              <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, display: 'flex', gap: '4px 16px', flexWrap: 'wrap' }}>
                {(s.saida_itens || []).map(it => (
                  <li key={it}>
                    <Badge tone={it === 'retorno' && agendado ? 'success' : 'warning'} dot>
                      {it === 'retorno' && s.retorno ? (agendado ? 'Retorno agendado' : `Retorno por volta de ${diaMes(s.retorno.data_prevista)}`) : (ROTULO_ITEM[it] || it)}
                    </Badge>
                  </li>
                ))}
              </ul>
              {s.retorno?.motivo && <div className="atd-apoio" style={{ marginTop: 6 }}>Motivo do retorno: {s.retorno.motivo}</div>}
              {s.saida_obs && <div style={{ fontSize: 13, marginTop: 8, padding: '8px 12px', borderRadius: 10, background: 'var(--apagado)' }}>Recado do médico: {s.saida_obs}</div>}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {pedeRetorno && <button type="button" className="atd-acao" onClick={() => agendar(s)}><CalendarPlus size={16} aria-hidden />Agendar retorno</button>}
              {s.paciente?.telefone && pedeRetorno && (
                <Button size="sm" variant="secondary" icon={MessageCircle} onClick={() => whatsapp(s)} disabled={enviando === s.id}>{enviando === s.id ? 'Enviando' : 'Enviar pelo WhatsApp'}</Button>
              )}
              <Button size="sm" variant="secondary" icon={Check} onClick={() => concluir(s)}>Concluir saída</Button>
            </div>
          </div>
        )
      })}
    </Card>
  )
}

/** Nome clicável: abre a ficha do paciente por cima da tela. */
export function NomePaciente({ id, nome }: { id?: string | null; nome?: string | null }) {
  if (!id) return <>{nome || 'Paciente'}</>
  return <button type="button" className="atd-paciente" onClick={() => abrirFicha(id)} title="Abrir a ficha">{nome || 'Paciente'}</button>
}
