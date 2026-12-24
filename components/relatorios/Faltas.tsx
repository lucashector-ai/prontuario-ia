'use client'
import { UserX } from '@/components/icones'
import { EmptyState } from '@/components/ui'
import type { CelulaFalta } from '@/lib/relatorios/calculos'
import { BASE_MINIMA, DIAS_CURTOS, DIAS_PLURAL, faixaHoras } from '@/lib/relatorios/calculos'
import { Dica, Secao, SkeletonBloco, T, nf, pctTxt } from './comuns'

// Um azul só, do claro (poucas faltas) ao escuro (muitas); o número aparece dentro do quadro a partir de 10%
const FAIXAS = [
  { ate: 0.05, cor: '#EDF2FD', label: 'até 5%' },
  { ate: 0.1, cor: '#D3DFFA', label: '5 a 10%' },
  { ate: 0.15, cor: '#9DB9F2', label: '10 a 15%' },
  { ate: 0.25, cor: '#3F6BDA', label: '15 a 25%' },
  { ate: Infinity, cor: '#2B4BA6', label: '25% ou mais' },
]
const corFaixa = (t: number) => {
  const f = FAIXAS.find(x => t < x.ate) || FAIXAS[FAIXAS.length - 1]
  return { bg: f.cor, escuro: t >= 0.15 }
}

export function Faltas({ mapa, ranking, insights, carregando, onCsv }: {
  mapa: CelulaFalta[][]
  ranking: { dia: number; hora: number; faltas: number; base: number; taxa: number }[]
  insights: string[]
  carregando: boolean
  onCsv: () => void
}) {
  const totalBase = mapa.flat().reduce((s, c) => s + c.base, 0)
  const horas = faixaHoras(mapa)
  const dias = [1, 2, 3, 4, 5, 6, 0].filter(d => d >= 1 && d <= 5 || mapa[d]?.some(c => c.base > 0))
  const maxFaltas = Math.max(1, ...ranking.map(r => r.faltas))

  return (
    <Secao id="faltas" titulo="Faltas" descricao="Faltas em relação às consultas que deveriam acontecer, por dia e horário." onCsv={onCsv}>
      {carregando ? <SkeletonBloco altura={220} /> : totalBase === 0 ? (
        <EmptyState icon={UserX} titulo="Sem consultas com resultado no período"
          descricao="Marque os horários como realizado ou faltou na agenda para ver onde as faltas se concentram." />
      ) : (
        <>
          {insights.length > 0 && (
            <ul style={{ margin: 0, paddingLeft: 18, listStyle: 'disc', display: 'grid', gap: 4, lineHeight: 1.5 }}>{insights.map((t, i) => <li key={i}>{t}</li>)}</ul>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 32, alignItems: 'flex-start' }}>
            {/* Mapa de calor */}
            <div style={{ minWidth: 0, flex: '2 1 440px' }}>
              <style dangerouslySetInnerHTML={{ __html: `@media (max-width: 759px) { .rel-mapa-h-impar { visibility: hidden; } }` }} />
              <div role="img" aria-label={`Mapa de calor da taxa de falta por dia e hora. Maior concentração: ${ranking[0] ? `${DIAS_PLURAL[ranking[0].dia]} às ${ranking[0].hora}h, ${pctTxt(ranking[0].taxa)}` : 'sem dados'}.`}
                style={{ display: 'grid', gridTemplateColumns: `34px repeat(${horas.length}, minmax(0, 1fr))`, gap: 3 }}>
                <span />
                {horas.map((h, k) => (
                  <span key={h} className={k % 2 ? 'rel-mapa-h-impar' : undefined} style={{ fontSize: 11.5, color: T.text.tertiary, textAlign: 'center' }}>{h}h</span>
                ))}
                {dias.map(d => (
                  <Linha key={d} d={d} horas={horas} mapa={mapa} />
                ))}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 12, fontSize: 12.5, color: T.text.quaternary }}>
                <span>Faltas</span>
                {FAIXAS.map(f => (
                  <span key={f.label} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ width: 12, height: 12, borderRadius: 3, background: f.cor }} />{f.label}
                  </span>
                ))}
                <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, background: T.bg.page, border: `1px dashed ${T.border.strong}`, boxSizing: 'border-box' }} />poucos dados
                </span>
              </div>
            </div>

            {/* Ranking */}
            <div style={{ minWidth: 0, flex: '1 1 260px' }}>
              <h3 className="rel-h3">Horários com mais faltas</h3>
              {ranking.length === 0 ? (
                <p style={{ fontSize: 13, color: T.text.quaternary, margin: 0 }}>Poucas faltas para apontar um horário.</p>
              ) : (
                <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {ranking.map(r => (
                    <li key={`${r.dia}-${r.hora}`} style={{ display: 'grid', gap: 7, fontVariantNumeric: 'tabular-nums' }}>
                      <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                        <span style={{ flex: 1 }}>{DIAS_PLURAL[r.dia]}, {r.hora}h</span>
                        <span style={{ fontWeight: 500 }}>{r.faltas}</span>
                        <span style={{ fontSize: 12.5, color: T.text.quaternary }}>de {r.base} ({pctTxt(r.taxa)})</span>
                      </span>
                      <span aria-hidden style={{ height: 8, borderRadius: 99, background: 'var(--apagado)', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${(r.faltas / maxFaltas) * 100}%`, background: 'var(--azul)', borderRadius: 99 }} /></span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </>
      )}
    </Secao>
  )
}

function Linha({ d, horas, mapa }: { d: number; horas: number[]; mapa: CelulaFalta[][] }) {
  return (
    <>
      <span style={{ fontSize: 12.5, color: T.text.secondary, alignSelf: 'center' }}>{DIAS_CURTOS[d]}</span>
      {horas.map(h => {
        const c = mapa[d][h]
        const confiavel = c.base >= BASE_MINIMA && c.taxa !== null
        const cor = confiavel ? corFaixa(c.taxa!) : null
        const texto = c.base === 0 ? `${DIAS_CURTOS[d]} ${h}h: sem atendimentos`
          : `${DIAS_PLURAL[d]} às ${h}h: ${c.faltas} ${c.faltas === 1 ? 'falta' : 'faltas'} em ${nf(c.base)} (${pctTxt(c.taxa, 1)})${confiavel ? '' : ', poucos dados'}`
        return (
          <Dica key={h} conteudo={texto} rotulo={texto} style={{ display: 'block' }}>
            <span style={{
              width: '100%', height: 30, borderRadius: 6, boxSizing: 'border-box',
              background: cor ? cor.bg : T.bg.page, border: cor ? 'none' : `1px dashed ${c.base ? T.border.strong : T.border.default}`,
              color: cor?.escuro ? '#fff' : T.text.muted, fontSize: 12, fontWeight: 500, display: 'grid', placeItems: 'center',
              cursor: 'default', overflow: 'hidden',
            }} className="rel-celula">
              <span className="rel-celula-txt">{confiavel && c.taxa! >= 0.1 ? Math.round(c.taxa! * 100) : ''}</span>
            </span>
          </Dica>
        )
      })}
    </>
  )
}
