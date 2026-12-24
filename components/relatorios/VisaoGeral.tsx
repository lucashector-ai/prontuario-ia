'use client'
import { Stethoscope, CircleCheck, UserX, CalendarX, UserPlus, Repeat, Info } from '@/components/icones'
import type { Resumo } from '@/lib/relatorios/calculos'
import { variacao } from '@/lib/relatorios/calculos'
import { Numero, Numeros, Secao, nf, pctTxt } from './comuns'
import { textoVariacao, type Base } from './texto'

export interface DadosVisao {
  atual: Resumo
  antes: Resumo
  novos: [number, number]
  retornos: { previstos: number; concluidos: number; fonte: 'tabela' | 'agenda' }
  retornosAntes: { previstos: number; concluidos: number }
}

export function VisaoGeral({ d, base, carregando, onCsv }: {
  d: DadosVisao | null
  base: Base
  carregando: boolean
  onCsv: () => void
}) {
  const a = d?.atual, b = d?.antes
  const v = (x: number | null | undefined, y: number | null | undefined, pp = false) => textoVariacao(variacao(x ?? null, y ?? null, pp), base)
  const min = (t: string) => t.charAt(0).toLowerCase() + t.slice(1)
  const plural = (n: number, um: string, varios: string) => `${nf(n)} ${n === 1 ? um : varios}`
  return (
    <Secao id="visao" titulo="Visão geral" onCsv={onCsv} solta>
      <Numeros colunas={3}>
        <Numero label="Consultas realizadas" icon={Stethoscope} carregando={carregando} valor={nf(a?.realizados ?? 0)} apoio={v(a?.realizados, b?.realizados)} />
        <Numero label="Presença" icon={CircleCheck} carregando={carregando} valor={pctTxt(a?.taxaComparecimento ?? null, 1)} apoio={v(a?.taxaComparecimento, b?.taxaComparecimento, true)}
          dica="Realizadas ÷ (realizadas + faltas). Cancelamentos e horários sem resultado marcado ficam de fora." />
        <Numero label="Faltas" icon={UserX} carregando={carregando} valor={pctTxt(a?.taxaFalta ?? null, 1)}
          apoio={<>{a && <>{plural(a.faltas, 'falta', 'faltas')}, </>}{min(v(a?.taxaFalta, b?.taxaFalta, true))}</>} />
        <Numero label="Cancelamentos" icon={CalendarX} carregando={carregando} valor={nf(a?.cancelados ?? 0)}
          apoio={<>{a && a.taxaCancelamento !== null && <>{pctTxt(a.taxaCancelamento)} da agenda, </>}{min(v(a?.cancelados, b?.cancelados))}</>} />
        <Numero label="Pacientes novos" icon={UserPlus} carregando={carregando} valor={nf(d?.novos[0] ?? 0)} apoio={v(d?.novos[0], d?.novos[1])} />
        <Numero label="Retornos concluídos" icon={Repeat} carregando={carregando} valor={nf(d?.retornos.concluidos ?? 0)}
          apoio={<>{d && <>de {plural(d.retornos.previstos, 'previsto', 'previstos')}, </>}{min(v(d?.retornos.concluidos, d?.retornosAntes.concluidos))}</>}
          dica={d?.retornos.fonte === 'tabela'
            ? 'Retornos com data prevista no período, da lista de Retornos. Concluídos são os marcados como concluídos.'
            : 'Agendamentos do tipo retorno no período. Concluídos são os marcados como realizados.'} />
      </Numeros>
      {!carregando && a && a.semDesfecho > 0 && (
        <p role="note" style={{ display: 'flex', gap: 8, margin: 0, color: 'var(--atencao)', fontSize: 13, lineHeight: 1.5 }}>
          <Info size={16} strokeWidth={1.6} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden />
          <span>
            {nf(a.semDesfecho)} {a.semDesfecho === 1 ? 'horário que já passou está' : 'horários que já passaram estão'} sem resultado e não {a.semDesfecho === 1 ? 'entra' : 'entram'} nas taxas.
            Marque como realizado ou faltou na agenda para deixar o relatório mais preciso.
          </span>
        </p>
      )}
    </Secao>
  )
}
