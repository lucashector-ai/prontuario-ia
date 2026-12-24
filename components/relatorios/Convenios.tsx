'use client'
import { PieChart } from '@/components/icones'
import { EmptyState } from '@/components/ui'
import type { LinhaConvenio } from '@/lib/relatorios/calculos'
import { MESES_CURTOS } from '@/lib/relatorios/periodo'
import { Secao, SkeletonBloco, nf, pctTxt } from './comuns'
import { Colunas } from './graficos'

export interface Evolucao { series: string[]; meses: { ini: Date; valores: Record<string, number>; total: number }[] }

export function Convenios({ linhas, evolucao, carregando, onCsv }: {
  linhas: LinhaConvenio[]
  evolucao: Evolucao | null
  carregando: boolean
  onCsv: () => void
}) {
  const max = Math.max(1, ...linhas.map(l => l.atendimentos))
  return (
    <Secao id="convenios" titulo="Convênios" descricao="Horários não cancelados, pelo convênio do paciente." onCsv={onCsv}>
      {carregando ? <SkeletonBloco altura={200} /> : linhas.length === 0 ? (
        <EmptyState icon={PieChart} titulo="Sem atendimentos no período" descricao="A divisão por convênio aparece quando houver consultas agendadas." />
      ) : (
        <div className="rel-duas" style={{ gap: 32, alignItems: 'start' }}>
          <div style={{ minWidth: 0, overflowX: 'auto', margin: '0 -8px' }}>
            <table className="rel-tabela">
              <thead><tr><th>Convênio</th><th className="so-largo" aria-hidden /><th>Atendimentos</th><th>Parte</th><th>Faltas</th></tr></thead>
              <tbody>
                {linhas.map(l => (
                  <tr key={l.nome}>
                    <td style={{ fontWeight: 500, maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis' }} title={l.nome}>{l.nome}</td>
                    <td className="so-largo" aria-hidden style={{ width: '34%' }}>
                      <span style={{ display: 'block', height: 8, borderRadius: 99, background: 'var(--apagado)', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${(l.atendimentos / max) * 100}%`, background: 'var(--azul)', borderRadius: 99 }} /></span>
                    </td>
                    <td>{nf(l.atendimentos)}</td><td className="suave">{pctTxt(l.parte)}</td><td>{pctTxt(l.taxaFalta)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {evolucao && (
            <div style={{ minWidth: 0 }}>
              <h3 className="rel-h3">Atendimentos por mês</h3>
              <Colunas titulo="Atendimentos por mês e convênio" altura={200} destaque={evolucao.meses.length - 1} itens={evolucao.meses.map(m => ({
                rotulo: MESES_CURTOS[m.ini.getMonth()], valor: m.total, dica: `${MESES_CURTOS[m.ini.getMonth()]} de ${m.ini.getFullYear()}: ${nf(m.total)}`,
                detalhe: evolucao.series.filter(s => m.valores[s] > 0).map(s => [s, m.valores[s]] as [string, number]),
              }))} />
            </div>
          )}
        </div>
      )}
    </Secao>
  )
}
