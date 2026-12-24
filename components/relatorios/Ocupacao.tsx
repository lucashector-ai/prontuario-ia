'use client'
import { CalendarClock } from '@/components/icones'
import { EmptyState } from '@/components/ui'
import type { Celula } from '@/lib/relatorios/calculos'
import { DIAS_CURTOS, DIAS_PLURAL } from '@/lib/relatorios/calculos'
import { InfoDica, Secao, SkeletonBloco, horasTxt, nf, pctTxt } from './comuns'
import { Colunas } from './graficos'

const DICA = 'Estimativa: minutos agendados (sem cancelados) ÷ minutos de atendimento disponíveis, pela agenda online de cada médico. Sem horário configurado, vale segunda a sexta das 9h às 18h, com almoço das 12h às 13h.'

export function Ocupacao({ porDia, porHora, total, ociosos, listaEspera, carregando, onCsv }: {
  porDia: Celula[]
  porHora: Celula[]
  total: Celula | null
  ociosos: { dia: number; hora: number; taxa: number; livresMin: number }[]
  listaEspera: number | null
  carregando: boolean
  onCsv: () => void
}) {
  const dias = [1, 2, 3, 4, 5, 6, 0].filter(d => porDia[d]?.disp > 0)
  const horas = porHora.map((c, h) => ({ c, h })).filter(x => x.c.disp > 0)
  const barra = (rotulo: string, nome: string, c: Celula) => ({
    rotulo, valor: Math.round((c.taxa ?? 0) * 100), dica: `${nome}: ${pctTxt(c.taxa)} ocupado`, detalhe: [['Agendado', horasTxt(c.ocup)], ['Disponível', horasTxt(c.disp)]] as [string, string][],
  })
  return (
    <Secao id="ocupacao" titulo="Ocupação da agenda" descricao="Quanto do horário de atendimento foi preenchido." onCsv={onCsv}
      acoes={total && !carregando ? (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--texto-2)' }}>
          No período: <b style={{ fontWeight: 600, color: 'var(--texto)' }}>{pctTxt(total.taxa)}</b><InfoDica texto={DICA} />
        </span>
      ) : undefined}>
      {carregando ? <SkeletonBloco altura={200} /> : !total || total.disp === 0 ? (
        <EmptyState icon={CalendarClock} titulo="Sem horário de atendimento no período"
          descricao="Configure dias e horários em Agenda online para estimarmos a ocupação." />
      ) : (
        <>
          <div className="rel-duas" style={{ gap: 32 }}>
            <div style={{ minWidth: 0 }}><h3 className="rel-h3">Por dia da semana</h3><Colunas titulo="Ocupação por dia da semana" sufixo="%" altura={170} itens={dias.map(d => barra(DIAS_CURTOS[d], DIAS_PLURAL[d], porDia[d]))} /></div>
            <div style={{ minWidth: 0 }}><h3 className="rel-h3">Por hora do dia</h3><Colunas titulo="Ocupação por hora do dia" sufixo="%" altura={170} itens={horas.map(({ c, h }) => barra(`${h}h`, `${h}h às ${h + 1}h`, c))} /></div>
          </div>
          <div className="rel-duas" style={{ gap: 32, borderTop: '1px solid var(--linha)', paddingTop: 16 }}>
            <div style={{ minWidth: 0 }}>
              <h3 className="rel-h3">Horários mais vazios</h3>
              {ociosos.length === 0 ? <p className="rel-apoio" style={{ margin: 0 }}>Nenhum horário abaixo de 50% de ocupação.</p> : (
                <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                  {ociosos.map((o, i) => (
                    <li key={`${o.dia}-${o.hora}`} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 40, borderTop: i ? '1px solid var(--linha)' : 0, fontVariantNumeric: 'tabular-nums' }}>
                      <span style={{ flex: 1 }}>{DIAS_PLURAL[o.dia]}, {o.hora}h</span>
                      <span style={{ fontSize: 13, color: 'var(--texto-3)' }}>{horasTxt(o.livresMin)} livres</span>
                      <span style={{ minWidth: 44, textAlign: 'right', fontWeight: 500 }}>{pctTxt(o.taxa)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {listaEspera !== null && (
              <div style={{ minWidth: 0 }}>
                <h3 className="rel-h3" style={{ marginBottom: 6 }}>Lista de espera</h3>
                <div style={{ fontSize: 24, fontWeight: 600, letterSpacing: '-.02em' }}>{nf(listaEspera)}</div>
                <p className="rel-apoio">
                  {listaEspera === 0 ? 'Ninguém aguarda vaga agora.'
                    : `${listaEspera === 1 ? 'Paciente aguardando vaga.' : 'Pacientes aguardando vaga.'}${ociosos.length ? ' Ofereça a eles os horários mais vazios.' : ''}`}
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </Secao>
  )
}
