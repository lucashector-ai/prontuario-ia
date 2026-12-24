'use client'
import { useMemo, useState } from 'react'
import { ArrowUp, ArrowDown, Users } from '@/components/icones'
import { Avatar, EmptyState, Select } from '@/components/ui'
import type { ColunaMedico, LinhaMedico } from '@/lib/relatorios/calculos'
import { ordenarLinhas, variacao } from '@/lib/relatorios/calculos'
import { InfoDica, Secao, SkeletonBloco, T, nf, pctTxt } from './comuns'

const DICA_OCUPACAO = 'Estimativa: soma da duração dos horários não cancelados ÷ horas de atendimento do período (dias e horário da agenda online do médico, sem o almoço; sem isso, segunda a sexta das 9h às 18h). Encaixes fora do horário podem passar de 100%.'

const COLUNAS: { id: ColunaMedico; label: string; dica?: string }[] = [
  { id: 'nome', label: 'Nome' },
  { id: 'realizados', label: 'Consultas' },
  { id: 'taxaFalta', label: 'Faltas' },
  { id: 'cancelados', label: 'Canceladas' },
  { id: 'ocupacao', label: 'Ocupação', dica: DICA_OCUPACAO },
  { id: 'novos', label: 'Novos' },
  { id: 'tele', label: 'Teleconsultas' },
  { id: 'retornos', label: 'Retornos' },
  { id: 'receita', label: 'Receita', dica: 'Estimativa: soma do valor dos procedimentos realizados, pela tabela de procedimentos da clínica. Consultas sem procedimento não entram.' },
]

const brl = (v: number) => v ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : 'Sem valor'
const semTitulo = (nome: string) => nome.replace(/^(Dr|Dra)\.?\s+/i, '')
const mudou = (l: LinhaMedico) => {
  const v = variacao(l.realizados, l.realizadosAntes)
  return v && v.sinal !== 0 && v.delta !== 'novo' ? `${v.sinal > 0 ? '+' : '−'}${v.delta}` : ''
}

export function PorMedico({ linhas, carregando, selecionado, onSelecionar, onCsv }: {
  linhas: LinhaMedico[]
  carregando: boolean
  selecionado: string | null
  onSelecionar: (id: string | null) => void
  onCsv: () => void
}) {
  const [col, setCol] = useState<ColunaMedico>('realizados')
  const [dir, setDir] = useState<'asc' | 'desc'>('desc')
  const ordenadas = useMemo(() => ordenarLinhas(linhas, col, dir), [linhas, col, dir])
  const ordenar = (c: ColunaMedico) => {
    if (c === col) setDir(dir === 'asc' ? 'desc' : 'asc')
    else { setCol(c); setDir(c === 'nome' ? 'asc' : 'desc') }
  }
  const clicar = (id: string) => onSelecionar(selecionado === id ? null : id)

  return (
    <Secao id="medicos" titulo="Por médico" descricao="Escolha um médico para ver o relatório inteiro só dele." onCsv={onCsv}>
      <style dangerouslySetInnerHTML={{ __html: `
        .rel-tab-med { display: block; } .rel-cards-med { display: none; }
        @media (max-width: 899px) { .rel-tab-med { display: none; } .rel-cards-med { display: grid; gap: 10px; } }
        .rel-linha-med { cursor: pointer; } .rel-linha-med:hover td { background: var(--passar); } .rel-linha-med[aria-pressed="true"] td { background: var(--azul-suave); }
        .rel-linha-med:focus-visible { outline: 2px solid var(--azul); outline-offset: -2px; border-radius: 8px; }
        .rel-ordem { display: inline-flex; align-items: center; gap: 4px; border: 0; background: none; padding: 4px 0; font: inherit; color: inherit; cursor: pointer; border-radius: 6px; } .rel-ordem:hover, [aria-sort$="ending"] .rel-ordem { color: var(--texto); }
        .rel-card-med { text-align: left; font: inherit; color: inherit; cursor: pointer; padding: 14px; border-radius: 12px; border: 1px solid ${T.border.default}; background: #fff; display: grid; gap: 12px; min-width: 0; } .rel-card-med[aria-pressed="true"] { border-color: var(--azul); background: var(--azul-suave); }
        .rel-card-med dl { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 10px; margin: 0; } .rel-card-med dt { font-size: 12.5px; color: var(--texto-3); } .rel-card-med dd { margin: 1px 0 0; font-weight: 500; }
      ` }} />
      {carregando ? <SkeletonBloco altura={160} /> : linhas.length === 0 ? (
        <EmptyState icon={Users} titulo="Nenhum médico encontrado" descricao="Cadastre médicos ativos na clínica para ver os números de cada um." />
      ) : (
        <>
          <div className="rel-tab-med" style={{ overflowX: 'auto', margin: '0 -8px' }}>
            <table className="rel-tabela">
              <thead>
                <tr>
                  {COLUNAS.map(c => (
                    <th key={c.id} aria-sort={col === c.id ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <button type="button" className="rel-ordem" onClick={() => ordenar(c.id)}>{c.label}{col === c.id && (dir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}</button>
                        {c.dica && <InfoDica texto={c.dica} />}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ordenadas.map(l => (
                  <tr key={l.id} className="rel-linha-med" tabIndex={0} role="button" aria-pressed={selecionado === l.id}
                    aria-label={`${selecionado === l.id ? 'Tirar o filtro de' : 'Ver só os números de'} ${l.nome}`}
                    onClick={() => clicar(l.id)} onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); clicar(l.id) } }}>
                    <td>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }} title={l.especialidade || undefined}>
                        <Avatar nome={semTitulo(l.nome)} size={28} /><span style={{ fontWeight: 500 }}>{l.nome}</span>
                      </span>
                    </td>
                    <td>{mudou(l) && <span className="suave" style={{ fontSize: 12.5, marginRight: 8 }}>{mudou(l)}</span>}<span style={{ fontWeight: 500 }}>{nf(l.realizados)}</span></td>
                    <td>{nf(l.faltas)}{l.taxaFalta !== null && <span className="suave"> ({pctTxt(l.taxaFalta)})</span>}</td>
                    <td>{nf(l.cancelados)}</td>
                    <td>{pctTxt(l.ocupacao)}</td>
                    <td>{nf(l.novos)}</td>
                    <td>{nf(l.tele)}</td>
                    <td>{nf(l.retornos)}</td>
                    <td className={l.receita ? undefined : 'suave'}>{brl(l.receita)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rel-cards-med">
            <Select value={col} onChange={e => { const c = e.target.value as ColunaMedico; setCol(c); setDir(c === 'nome' ? 'asc' : 'desc') }} aria-label="Ordenar médicos por">
              {COLUNAS.map(c => <option key={c.id} value={c.id}>Ordenar por {c.label.toLowerCase()}</option>)}
            </Select>
            {ordenadas.map(l => (
              <button key={l.id} type="button" className="rel-card-med" onClick={() => clicar(l.id)} aria-pressed={selecionado === l.id}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Avatar nome={semTitulo(l.nome)} size={32} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontWeight: 500 }}>{l.nome}</span>
                    {l.especialidade && <span style={{ fontSize: 12.5, color: 'var(--texto-3)' }}>{l.especialidade}</span>}
                  </span>
                  <span style={{ textAlign: 'right' }}><span style={{ fontSize: 21, fontWeight: 600, letterSpacing: '-.02em' }}>{nf(l.realizados)}</span>{mudou(l) && <span style={{ display: 'block', fontSize: 12.5, color: 'var(--texto-3)' }}>{mudou(l)}</span>}</span>
                </span>
                <dl>
                  {([['Faltas', l.taxaFalta === null ? nf(l.faltas) : `${l.faltas} (${pctTxt(l.taxaFalta)})`], ['Canceladas', nf(l.cancelados)], ['Ocupação', pctTxt(l.ocupacao)], ['Novos', nf(l.novos)], ['Teleconsultas', nf(l.tele)], ['Retornos', nf(l.retornos)], ['Receita', brl(l.receita)]] as const)
                    .map(([t, v]) => <div key={t} style={{ minWidth: 0 }}><dt>{t}</dt><dd>{v}</dd></div>)}
                </dl>
              </button>
            ))}
          </div>
        </>
      )}
    </Secao>
  )
}
