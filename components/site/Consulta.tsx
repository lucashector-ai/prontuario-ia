'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, ClipboardList, FlaskConical, Mic, PenLine, Pill, Sparkles } from '@/components/icones'
import s from './site.module.css'

/* Demonstração da consulta no site. Pessoas e dados são fictícios. */

const FALAS: ['p' | 'm', string][] = [
  ['p', 'Doutor, estou com uma dor de cabeça forte do lado direito há três dias.'],
  ['m', 'Tem incômodo com a luz ou enjoo?'],
  ['p', 'Muito incômodo com a luz. E ontem vomitei.'],
  ['m', 'A pressão está controlada? Tomou a losartana certinho?'],
  ['p', 'Tomei sim, todos os dias de manhã.'],
  ['m', 'Tomou algum remédio para a dor?'],
  ['p', 'Só paracetamol, ontem à noite.'],
]
const SOAP = [
  ['S', 'Subjetivo', 'Cefaleia à direita há 3 dias, com fotofobia e um episódio de vômito.'],
  ['O', 'Objetivo', 'Pressão arterial a aferir na consulta.'],
  ['A', 'Avaliação', 'Quadro compatível com crise de enxaqueca.'],
  ['P', 'Plano', 'Diário de dor e revisão da medicação.'],
]
const RECEITA = [
  ['Losartana 50 mg', '1 comprimido pela manhã'],
  ['Metformina 500 mg', '1 comprimido, 2 vezes ao dia'],
  ['AAS 100 mg', '1 comprimido pela manhã'],
]
const GLICADA: [string, number][] = [['jan 24', 8.4], ['jul 24', 8.0], ['jan 25', 7.7], ['jul 25', 7.4], ['jan 26', 7.1]]
const ONDA = [8, 14, 24, 18, 34, 22, 12, 28, 40, 26, 16, 30, 20, 10, 24, 36, 18, 12, 26, 32, 14, 8, 20, 28, 16, 10]
const ABAS = [['prontuario', 'Prontuário', ClipboardList], ['receita', 'Receita', Pill], ['exames', 'Exames', FlaskConical]] as const

/** Conta os segundos só enquanto a demonstração está na tela. */
function Cronometro() {
  const ref = useRef<HTMLSpanElement>(null)
  const [t, setT] = useState(134)
  useEffect(() => {
    if (!ref.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let relogio: ReturnType<typeof setInterval> | undefined
    const obs = new IntersectionObserver(([i]) => {
      clearInterval(relogio)
      if (i.isIntersecting) relogio = setInterval(() => setT(n => (n >= 599 ? 134 : n + 1)), 1000)
    })
    obs.observe(ref.current)
    return () => { clearInterval(relogio); obs.disconnect() }
  }, [])
  return <span ref={ref} aria-hidden className={s.tempo}>0{Math.floor(t / 60)}:{String(t % 60).padStart(2, '0')}</span>
}

function Prontuario() {
  return (
    <>
      <div className={s.folha}>
        <div className={s.folhaTopo}><strong>Transcrição</strong><span className={s.gravando}><i />Gravando</span></div>
        {FALAS.map(([quem, texto], i) => (
          <div key={texto} className={`${s.fala} ${quem === 'm' ? s.falaMedico : ''}`} style={{ '--i': i } as React.CSSProperties}>
            <img src={quem === 'm' ? '/site/avatar-medico.jpg' : '/site/avatar-paciente.jpg'} alt={quem === 'm' ? 'Médico' : 'Paciente'} width={34} height={34} loading="lazy" />
            <p>{texto}</p>
          </div>
        ))}
        <div className={s.gravador}>
          <span className={s.microfone}><Mic size={21} /></span>
          <span className={s.onda} aria-hidden>{ONDA.map((h, i) => <i key={i} style={{ height: h }} />)}</span>
          <Cronometro />
        </div>
      </div>
      <div className={s.folha}>
        <div className={s.folhaTopo}><strong><Sparkles size={19} color="#3F6BDA" />Prontuário SOAP</strong><span className={s.selo}>Rascunho da IA</span></div>
        {SOAP.map(([letra, nome, texto], i) => (
          <div key={letra} className={s.soap} style={{ '--i': i } as React.CSSProperties}>
            <span aria-hidden>{letra}</span><div><b>{nome}</b><p>{texto}</p></div>
          </div>
        ))}
        <div className={s.cids}><span>G43.9 Enxaqueca</span><span>I10 Hipertensão</span></div>
        <div className={s.pe}><span className={s.botaoFalso}><PenLine size={17} />Editar</span><span className={`${s.botaoFalso} ${s.principal}`}><Check size={18} />Revisar e assinar</span></div>
      </div>
    </>
  )
}

function Receita() {
  return (
    <div className={s.folha}>
      <div className={s.folhaTopo}><strong><Pill size={19} color="#3F6BDA" />Receita na Memed</strong><span className={s.selo}>Dados preenchidos</span></div>
      {RECEITA.map(([nome, uso]) => (
        <div key={nome} className={s.remedio}><span className={s.capsula}><Pill size={19} /></span><div><b>{nome}</b><p>{uso}</p></div><em>30 dias</em></div>
      ))}
      <div className={s.pe}><span className={`${s.botaoFalso} ${s.principal}`}><Check size={18} />Assinar com ICP-Brasil</span></div>
    </div>
  )
}

function Exames() {
  const pts = GLICADA.map(([, v], i) => [40 + i * 130, 30 + (8.6 - v) * 90])
  return (
    <div className={s.folha}>
      <div className={s.folhaTopo}><strong><FlaskConical size={19} color="#3F6BDA" />Hemoglobina glicada</strong><span className={s.selo}>Exemplo</span></div>
      <svg viewBox="0 0 600 220" role="img" aria-label={'Hemoglobina glicada: ' + GLICADA.map(([d, v]) => `${d}, ${String(v).replace('.', ',')}%`).join('; ')} className={s.grafico}>
        {[40, 95, 150].map(y => <line key={y} x1="20" x2="580" y1={y} y2={y} stroke="#E6EAF2" />)}
        <polyline points={pts.map(p => p.join(',')).join(' ')} fill="none" stroke="#3F6BDA" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map(([x, y], i) => (
          <g key={x}><circle cx={x} cy={y} r="5" fill="#fff" stroke="#3F6BDA" strokeWidth="2.5" />
            <text x={x} y={y - 14} textAnchor="middle" fontSize="15" fontWeight="600" fill="#14233B">{String(GLICADA[i][1]).replace('.', ',')}%</text>
            <text x={x} y="212" textAnchor="middle" fontSize="13.5" fill="#526179">{GLICADA[i][0]}</text></g>
        ))}
      </svg>
      <div className={s.leitura}><Sparkles size={20} color="#3F6BDA" /><div><b>Leitura inicial da IA</b><p>Queda contínua nos últimos cinco exames. O valor ainda merece atenção no retorno.</p></div></div>
      <div className={s.pe}><span className={`${s.botaoFalso} ${s.principal}`}><Check size={18} />Revisar e guardar</span></div>
    </div>
  )
}

export function Consulta() {
  const [aba, setAba] = useState<(typeof ABAS)[number][0]>('prontuario')
  return (
    <div id="consulta" className={`${s.entra} ${s.luzCartao} ${s.azul} ${s.consulta}`}>
      <div className={s.consultaTopo}>
        <div><p className={s.quando}>Durante a consulta</p><h3 className={s.h3}>Você conversa. A IA escreve e você assina.</h3></div>
        <div role="group" aria-label="O que a IA prepara" className={s.trilho}>
          {ABAS.map(([id, nome, I]) => <button key={id} type="button" aria-pressed={aba === id} onClick={() => setAba(id)}><I size={19} />{nome}</button>)}
        </div>
      </div>
      <div className={s.vidro}>
        <div className={s.paciente}>
          <img src="/site/avatar-paciente.jpg" alt="" width={48} height={48} loading="lazy" />
          <div><b>Maria Aparecida Souza</b><p>44 anos, última consulta em 29 de abril</p></div>
          <div className={s.condicoes}><span>Hipertensão</span><span>Diabetes tipo 2</span></div>
        </div>
        <div className={s.folhas} aria-live="polite">{aba === 'prontuario' ? <Prontuario /> : aba === 'receita' ? <Receita /> : <Exames />}</div>
      </div>
    </div>
  )
}
