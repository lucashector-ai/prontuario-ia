'use client'
/** Evolução por período: indicadores, atendimentos por mês, CIDs, convênios e o PDF mensal (era o antigo Início). */

import { FILTRO_APOIO } from '@/lib/cargos'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { LucideIcon } from '@/components/icones'
import {
  Stethoscope, UserPlus, Video, CircleCheck, Calendar, ChevronDown, ChevronLeft, ChevronRight, History, Download,
  Check, Plus, ChartColumn, PieChart, RotateCw,
} from '@/components/icones'
import { supabase } from '@/lib/supabase'
import { abrirDocumentoHtml } from '@/lib/abrir-html'
import { tokens } from '@/lib/design-tokens'
import { AcoesDoCabecalho, Button, Card, EmptyState, Icon, IconButton, Modal, SegmentedControl } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { normalizarConvenio } from '@/lib/convenios'
import { avisoDemo, comDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'
import { dadosDashboardDemo, MEDICOS_DEMO } from './evolucaoDemo'
import { Numero, Numeros, SkeletonBloco, nf } from './comuns'
import { Colunas, Linhas } from './graficos'
import { baseDaEvolucao, textoVariacao } from './texto'
const T = tokens
type Periodo = 'hoje' | 'semana' | 'mes' | 'ano'
type Comparacao = 'anterior' | 'ano_passado'
type Intervalo = { ini: Date; fim: Date }

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const MESES_CURTOS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

// Tipos de atendimento somados em cada mês; a divisão aparece na dica e no rodapé do gráfico
const SERIES = [
  { id: 'presencial', label: 'Presencial' },
  { id: 'retorno', label: 'Retorno' },
  { id: 'tele', label: 'Teleconsulta' },
  { id: 'exame', label: 'Exames' },
] as const
type SerieId = typeof SERIES[number]['id']

const ANTERIOR: Record<Periodo, string> = { hoje: 'Dia anterior', semana: 'Semana anterior', mes: 'Mês anterior', ano: 'Ano anterior' }

// ── Datas ────────────────────────────────────────────────────────────────────

function intervaloDe(p: Periodo, ref: Date): Intervalo {
  const d = new Date(ref); d.setHours(0, 0, 0, 0)
  if (p === 'hoje') { const fim = new Date(d); fim.setDate(fim.getDate() + 1); return { ini: d, fim } }
  if (p === 'semana') {
    const ini = new Date(d); ini.setDate(ini.getDate() - ((ini.getDay() + 6) % 7)) // segunda
    const fim = new Date(ini); fim.setDate(fim.getDate() + 7)
    return { ini, fim }
  }
  if (p === 'mes') return { ini: new Date(d.getFullYear(), d.getMonth(), 1), fim: new Date(d.getFullYear(), d.getMonth() + 1, 1) }
  return { ini: new Date(d.getFullYear(), 0, 1), fim: new Date(d.getFullYear() + 1, 0, 1) }
}

function deslocar(p: Periodo, ref: Date, n: number): Date {
  const d = new Date(ref)
  if (p === 'hoje') d.setDate(d.getDate() + n)
  else if (p === 'semana') d.setDate(d.getDate() + 7 * n)
  else if (p === 'mes') d.setMonth(d.getMonth() + n, 1)
  else d.setFullYear(d.getFullYear() + n)
  return d
}

function intervaloComparacao(p: Periodo, ref: Date, c: Comparacao): Intervalo {
  if (c === 'anterior') return intervaloDe(p, deslocar(p, ref, -1))
  const r = new Date(ref); r.setFullYear(r.getFullYear() - 1)
  return intervaloDe(p, r)
}

function rotuloIntervalo(p: Periodo, ref: Date): string {
  const { ini, fim } = intervaloDe(p, ref)
  if (p === 'hoje') return ref.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '')
  if (p === 'semana') {
    const ult = new Date(fim); ult.setDate(ult.getDate() - 1)
    const m1 = MESES_CURTOS[ini.getMonth()].toLowerCase(), m2 = MESES_CURTOS[ult.getMonth()].toLowerCase()
    return `${ini.getDate()}${m1 !== m2 ? ' ' + m1 : ''} a ${ult.getDate()} ${m2} ${ult.getFullYear()}`
  }
  if (p === 'mes') return `${MESES[ref.getMonth()]} de ${ref.getFullYear()}`
  return String(ref.getFullYear())
}

const iso = (d: Date) => d.toISOString()

function variacao(atual: number, anterior: number) {
  if (atual === anterior) return { delta: '0%', sinal: 0 }
  if (anterior === 0) return { delta: 'novo', sinal: 1 }
  const pct = Math.round(((atual - anterior) / anterior) * 100)
  return { delta: `${Math.abs(pct)}%`, sinal: Math.sign(pct) }
}

// ── Página ───────────────────────────────────────────────────────────────────

export function Evolucao({ abas }: { abas: React.ReactNode }) {
  const router = useRouter()
  const [medico, setMedico] = useState<any>(null)
  const [medicos, setMedicos] = useState<{ id: string; nome: string }[]>([])
  const medicoIds = useMemo(() => medicos.map(m => m.id), [medicos])

  const [periodo, setPeriodo] = useState<Periodo>('mes')
  const [ref, setRef] = useState(() => new Date())
  const [comparacao, setComparacao] = useState<Comparacao>('anterior')
  const [aberto, setAberto] = useState<null | 'data' | 'cmp'>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)
  const [gerandoRelatorio, setGerandoRelatorio] = useState(false)

  const [kpis, setKpis] = useState({ consultas: [0, 0], novos: [0, 0], tele: [0, 0], comparecimento: [null, null] as (number | null)[] })
  const [escolhendo, setEscolhendo] = useState(false)   // de qual médico é o PDF do mês
  const [porMes, setPorMes] = useState<Record<SerieId, number>[]>([])
  const [cids, setCids] = useState<{ codigo: string; descricao: string; n: number; antes: number }[]>([])
  const [convenios, setConvenios] = useState<{ label: string; n: number }[]>([])

  useEffect(() => {
    // Demonstração: médica com acesso de gestora, dois médicos fictícios, nada do banco
    if (ehDemo()) { setMedico(MEDICO_DEMO); setMedicos(MEDICOS_DEMO); return }
    const ca = localStorage.getItem('clinica_admin')
    const m = localStorage.getItem('medico')
    if (!ca && !m) { router.push('/login'); return }
    if (ca) {
      const adminData = JSON.parse(ca)
      setMedico(adminData)
      ;(async () => {
        const { data: meds } = await supabase
          .from('medicos').select('id, nome').eq('clinica_id', adminData.clinica_id || adminData.id).not('cargo', 'in', FILTRO_APOIO).eq('ativo', true)
        setMedicos(meds || [])
        if (!meds?.length) setCarregando(false)
      })()
    } else {
      const medicoData = JSON.parse(m!)
      setMedico(medicoData)
      setMedicos([{ id: medicoData.id, nome: medicoData.nome }])
    }
  }, [router])

  useEffect(() => {
    if (medico && medicoIds.length > 0) carregarDados()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [medico, medicoIds, periodo, ref, comparacao])

  const pedido = useRef(0)   // só a última busca escreve na tela
  const carregarDados = async () => {
    const este = ++pedido.current
    setCarregando(true); setErro(false)
    const r = intervaloDe(periodo, ref)
    const p = intervaloComparacao(periodo, ref, comparacao)
    if (ehDemo()) {
      const d = dadosDashboardDemo(r, p, ref.getFullYear())
      setKpis(d.kpis); setPorMes(d.porMes); setCids(d.cids); setConvenios(d.convenios)
      setCarregando(false)
      return
    }
    const agora = new Date()
    const ano = { ini: new Date(ref.getFullYear(), 0, 1), fim: new Date(ref.getFullYear() + 1, 0, 1) }

    const contar = (tabela: string, campo: string, i: Intervalo) =>
      supabase.from(tabela).select('*', { count: 'exact', head: true }).in('medico_id', medicoIds).gte(campo, iso(i.ini)).lt(campo, iso(i.fim))
    const agsPassados = (i: Intervalo) =>
      supabase.from('agendamentos').select('status').in('medico_id', medicoIds)
        .gte('data_hora', iso(i.ini)).lt('data_hora', iso(i.fim < agora ? i.fim : agora))

    const [cR, cP, nR, nP, tR, tP, aR, aP, anoR, cidR, cidP, convR] = await Promise.all([
      contar('consultas', 'criado_em', r), contar('consultas', 'criado_em', p),
      contar('pacientes', 'criado_em', r), contar('pacientes', 'criado_em', p),
      contar('teleconsultas', 'criado_em', r), contar('teleconsultas', 'criado_em', p),
      agsPassados(r), agsPassados(p),
      supabase.from('agendamentos').select('data_hora, tipo, status, meet_link').in('medico_id', medicoIds)
        .gte('data_hora', iso(ano.ini)).lt('data_hora', iso(ano.fim)),
      supabase.from('consultas').select('cids').in('medico_id', medicoIds).gte('criado_em', iso(r.ini)).lt('criado_em', iso(r.fim)),
      supabase.from('consultas').select('cids').in('medico_id', medicoIds).gte('criado_em', iso(p.ini)).lt('criado_em', iso(p.fim)),
      supabase.from('agendamentos').select('status, pacientes:paciente_id(convenio)').in('medico_id', medicoIds)
        .gte('data_hora', iso(r.ini)).lt('data_hora', iso(r.fim)),
    ])

    if (este !== pedido.current) return
    if ([cR, cP, nR, nP, tR, tP, aR, aP, anoR, cidR, cidP, convR].some(x => x.error)) { setErro(true); setCarregando(false); return }

    const comparecimento = (rows: any[] | null) => {
      const validos = (rows || []).filter(a => a.status !== 'cancelado')
      if (!validos.length) return null
      const faltas = validos.filter(a => a.status === 'faltou' || a.status === 'agendado').length
      return Math.round((1 - faltas / validos.length) * 100)
    }
    setKpis({
      consultas: [cR.count || 0, cP.count || 0],
      novos: [nR.count || 0, nP.count || 0],
      tele: [tR.count || 0, tP.count || 0],
      comparecimento: [comparecimento(aR.data), comparecimento(aP.data)],
    })

    // Atendimentos por mês (ano da data de referência), empilhados por tipo
    const meses: Record<SerieId, number>[] = Array.from({ length: 12 }, () => ({ presencial: 0, retorno: 0, tele: 0, exame: 0 }))
    ;(anoR.data || []).forEach((a: any) => {
      if (a.status === 'cancelado') return
      const m = new Date(a.data_hora).getMonth()
      const serie: SerieId = a.meet_link ? 'tele' : a.tipo === 'retorno' ? 'retorno' : a.tipo === 'exame' ? 'exame' : 'presencial'
      meses[m][serie]++
    })
    setPorMes(meses)

    const contarCids = (rows: any[] | null) => {
      const mapa: Record<string, { codigo: string; descricao: string; n: number }> = {}
      ;(rows || []).forEach((c: any) => (c.cids || []).forEach((cid: any) => {
        if (!cid?.codigo) return
        mapa[cid.codigo] ??= { codigo: cid.codigo, descricao: cid.descricao || '', n: 0 }
        mapa[cid.codigo].n++
      }))
      return mapa
    }
    const atual = contarCids(cidR.data), antes = contarCids(cidP.data)
    setCids(Object.values(atual).sort((a, b) => b.n - a.n).slice(0, 5).map(c => ({ ...c, antes: antes[c.codigo]?.n || 0 })))

    const conv: Record<string, number> = {}
    ;(convR.data || []).forEach((a: any) => {
      if (a.status === 'cancelado') return
      const nome = normalizarConvenio(a.pacientes?.convenio)
      conv[nome] = (conv[nome] || 0) + 1
    })
    const ordenados = Object.entries(conv).sort((a, b) => b[1] - a[1])
    const top = ordenados.slice(0, 4).map(([label, n]) => ({ label, n }))
    const resto = ordenados.slice(4).reduce((s, [, n]) => s + n, 0)
    setConvenios(resto > 0 ? [...top, { label: 'Outros', n: resto }] : top)

    setCarregando(false)
  }

  const gerarRelatorio = async (medicoId: string) => {
    setEscolhendo(false)
    if (ehDemo()) { avisoDemo('Demonstração: o relatório mensal em PDF é gerado com os dados reais da clínica.'); return }
    setGerandoRelatorio(true)
    await abrirDocumentoHtml('/api/pdf-relatorio-mensal', { medico_id: medicoId }, { falha: 'O relatório não foi gerado. Tente de novo em instantes.' })
    setGerandoRelatorio(false)
  }

  if (!medico) return null

  const nomeComparacao = comparacao === 'anterior' ? ANTERIOR[periodo] : 'Ano passado'
  const base = baseDaEvolucao(periodo, comparacao === 'ano_passado')
  const [comp, compAntes] = kpis.comparecimento
  const vComp = comp === null || compAntes === null ? null
    : { delta: `${Math.abs(comp - compAntes)},0 p.p.`, sinal: Math.sign(comp - compAntes) }
  const cmp = ([x, y]: number[]) => textoVariacao(variacao(x, y), base)

  const semDados = !carregando && porMes.every(m => SERIES.every(s => m[s.id] === 0)) && cids.length === 0

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <AcoesDoCabecalho>
        <Button variant="secondary" icon={Download} onClick={() => medicos.length > 1 ? setEscolhendo(true) : gerarRelatorio(medicoIds[0] || medico.id)} disabled={gerandoRelatorio}>{gerandoRelatorio ? 'Gerando PDF' : 'PDF do mês'}</Button>
      </AcoesDoCabecalho>
      {escolhendo && (
        <Modal titulo="PDF do mês de quem?" largura={420} onClose={() => setEscolhendo(false)}>
          <div style={{ display: 'grid', gap: 8 }}>{medicos.map(m => <Button key={m.id} variant="secondary" block onClick={() => gerarRelatorio(m.id)}>{m.nome}</Button>)}</div>
        </Modal>
      )}

      <div className="rel-filtros">
        {abas}
        <div style={{ flex: 1 }} />
        <SegmentedControl<Periodo>
          options={[{ value: 'hoje', label: 'Hoje' }, { value: 'semana', label: 'Semana' }, { value: 'mes', label: 'Mês' }, { value: 'ano', label: 'Ano' }]}
          value={periodo}
          onChange={v => { setPeriodo(v); setRef(new Date()) }}
        />
        <div className="evo-datas">
          <Popover
            aberto={aberto === 'data'}
            onFechar={() => setAberto(null)}
            gatilho={<BotaoFiltro icon={Calendar} aberto={aberto === 'data'} onClick={() => setAberto(aberto === 'data' ? null : 'data')}>{rotuloIntervalo(periodo, ref)}</BotaoFiltro>}
            largura={260}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 4px 10px' }}>
              <IconButton icon={ChevronLeft} size={34} aria-label="Período anterior" onClick={() => setRef(deslocar(periodo, ref, -1))} />
              <span style={{ fontSize: 13.5, fontWeight: 500 }}>{rotuloIntervalo(periodo, ref)}</span>
              <IconButton icon={ChevronRight} size={34} aria-label="Próximo período" onClick={() => setRef(deslocar(periodo, ref, 1))} />
            </div>
            <div style={{ display: 'flex', gap: 6, paddingTop: 10, borderTop: `1px solid ${T.border.muted}`, flexWrap: 'wrap' }}>
              {[
                { label: periodo === 'hoje' ? 'Hoje' : periodo === 'semana' ? 'Esta semana' : periodo === 'mes' ? 'Este mês' : 'Este ano', fn: () => setRef(new Date()) },
                { label: periodo === 'hoje' ? 'Ontem' : periodo === 'semana' ? 'Semana passada' : periodo === 'mes' ? 'Mês passado' : 'Ano passado', fn: () => setRef(deslocar(periodo, new Date(), -1)) },
              ].map(pr => (
                <button key={pr.label} type="button" onClick={() => { pr.fn(); setAberto(null) }} style={chipPreset}>{pr.label}</button>
              ))}
            </div>
          </Popover>

          <span className="evo-com">comparado com</span>

          <Popover
            aberto={aberto === 'cmp'}
            onFechar={() => setAberto(null)}
            gatilho={<BotaoFiltro icon={History} aberto={aberto === 'cmp'} onClick={() => setAberto(aberto === 'cmp' ? null : 'cmp')}>{nomeComparacao}</BotaoFiltro>}
            largura={240}
          >
            {([['anterior', ANTERIOR[periodo]], ['ano_passado', 'Mesmo período do ano passado']] as [Comparacao, string][]).map(([v, l]) => (
              <button key={v} type="button" aria-pressed={comparacao === v} onClick={() => { setComparacao(v); setAberto(null) }} style={itemPopover}
                onMouseEnter={e => e.currentTarget.style.background = T.bg.hover} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                <span style={{ flex: 1, fontWeight: comparacao === v ? 600 : 500 }}>{l}</span>
                {comparacao === v && <Check size={15} color={T.brand.primary} />}
              </button>
            ))}
          </Popover>
        </div>
      </div>

      {erro ? (
        <Card><EmptyState icon={ChartColumn} titulo="Os números não carregaram" descricao="Confira a conexão com a internet e tente de novo."
          acao={<Button variant="secondary" icon={RotateCw} onClick={carregarDados}>Tentar de novo</Button>} /></Card>
      ) : <>
        <Numeros>
          <Numero label="Consultas" icon={Stethoscope} valor={nf(kpis.consultas[0])} apoio={cmp(kpis.consultas)} carregando={carregando} />
          <Numero label="Presença" icon={CircleCheck} valor={comp === null ? 'Sem dados' : `${comp}%`} apoio={textoVariacao(vComp, base)} carregando={carregando} />
          <Numero label="Pacientes novos" icon={UserPlus} valor={nf(kpis.novos[0])} apoio={cmp(kpis.novos)} carregando={carregando} />
          <Numero label="Teleconsultas" icon={Video} valor={nf(kpis.tele[0])} apoio={cmp(kpis.tele)} carregando={carregando} />
        </Numeros>
        <GraficoMeses dados={porMes} ano={ref.getFullYear()} carregando={carregando} vazio={semDados} onAgendar={() => router.push(comDemo('/agenda?novo=1'))} />
        <div className="rel-duas">
          <CidsFrequentes itens={cids} carregando={carregando} />
          <Convenios itens={convenios} carregando={carregando} />
        </div>
      </>}
    </>
  )
}

// ── Peças da barra de filtros ────────────────────────────────────────────────

const chipPreset: React.CSSProperties = {
  minHeight: 32, padding: '0 10px', borderRadius: 8, border: `1px solid ${T.border.default}`, background: '#fff',
  fontSize: 13, fontWeight: 500, color: T.text.primary, cursor: 'pointer', fontFamily: 'inherit',
}
const itemPopover: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '9px 10px', borderRadius: 10, border: 'none',
  background: 'transparent', fontSize: 13, color: T.text.strong, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
}

function BotaoFiltro({ icon, children, onClick, aberto }: { icon: LucideIcon; children: React.ReactNode; onClick: () => void; aberto: boolean }) {
  return (
    <Button variant="secondary" icon={icon} onClick={onClick} aria-expanded={aberto}>
      {children}<ChevronDown size={14} color={T.text.tertiary} aria-hidden />
    </Button>
  )
}

function Popover({ aberto, onFechar, gatilho, children, largura }: {
  aberto: boolean; onFechar: () => void; gatilho: React.ReactNode; children: React.ReactNode; largura: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!aberto) return
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onFechar() }
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar() }
    document.addEventListener('mousedown', h); window.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', h); window.removeEventListener('keydown', k) }
  }, [aberto, onFechar])
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      {gatilho}
      {aberto && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 8px)', right: 0, width: largura, background: '#fff', zIndex: 50,
          border: `1px solid ${T.border.default}`, borderRadius: 12, boxShadow: T.shadow.lg, padding: 8,
        }}>{children}</div>
      )}
    </div>
  )
}

// ── Seções ───────────────────────────────────────────────────────────────────

function GraficoMeses({ dados, ano, carregando, vazio, onAgendar }: {
  dados: Record<SerieId, number>[]; ano: number; carregando: boolean; vazio: boolean; onAgendar: () => void
}) {
  const [hover, setHover] = useState<number | null>(null)
  const totais = dados.map(m => SERIES.reduce((s, x) => s + m[x.id], 0))
  const mesAtual = new Date().getFullYear() === ano ? new Date().getMonth() : 11
  const i = hover !== null && hover <= mesAtual ? hover : mesAtual
  return (
    <Card titulo={`Atendimentos em ${ano}`} acao={!carregando && !vazio && <span aria-hidden style={{ color: 'var(--texto-2)' }}>{MESES_CURTOS[i]}: {nf(totais[i] || 0)} {totais[i] === 1 ? 'atendimento' : 'atendimentos'}</span>}>
      {carregando ? <SkeletonBloco altura={230} /> : vazio ? (
        <EmptyState icon={ChartColumn} titulo="Ainda não há atendimentos" descricao="Quando você registrar consultas, a evolução mês a mês aparece aqui."
          acao={<Button variant="secondary" icon={Plus} onClick={onAgendar}>Agendar consulta</Button>} />
      ) : (
        <>
          <Colunas titulo={`Atendimentos por mês em ${ano}`} altura={230} destaque={mesAtual} onAtivo={setHover} itens={dados.map((m, k) => ({
            rotulo: MESES_CURTOS[k], valor: totais[k], futuro: k > mesAtual && !totais[k], dica: `${MESES[k]}: ${nf(totais[k])}`,
            detalhe: SERIES.map(s => [s.label, m[s.id]] as [string, number]),
          }))} />
          <dl className="evo-soma">{SERIES.map(s => <div key={s.id}><dt>{s.label}</dt><dd>{nf(dados.reduce((n, m) => n + m[s.id], 0))}</dd></div>)}</dl>
        </>
      )}
    </Card>
  )
}

function CidsFrequentes({ itens, carregando }: { itens: { codigo: string; descricao: string; n: number; antes: number }[]; carregando: boolean }) {
  return (
    <Card titulo="CIDs mais frequentes">
      {carregando ? <SkeletonBloco altura={180} /> : itens.length === 0 ? (
        <EmptyState icon={Stethoscope} titulo="Sem diagnósticos registrados" descricao="Os CIDs mais frequentes aparecem depois das primeiras consultas." />
      ) : (
        <div style={{ margin: '0 -8px' }}>
          <table className="rel-tabela" style={{ tableLayout: 'fixed' }}>
            <thead><tr><th style={{ width: 72 }}>CID</th><th className="esq">Descrição</th><th style={{ width: 84 }}>Registros</th><th style={{ width: 84 }}>Variação</th></tr></thead>
            <tbody>{itens.map(c => {
              const d = c.antes === 0 ? null : Math.round(((c.n - c.antes) / c.antes) * 100)
              return (
                <tr key={c.codigo}>
                  <td className="suave">{c.codigo}</td>
                  <td className="esq" title={c.descricao} style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.descricao || 'Sem descrição'}</td>
                  <td>{nf(c.n)}</td><td className="suave">{d === null ? 'Novo' : d === 0 ? 'Igual' : `${d > 0 ? '+' : '−'}${Math.abs(d)}%`}</td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

function Convenios({ itens, carregando }: { itens: { label: string; n: number }[]; carregando: boolean }) {
  const total = itens.reduce((s, x) => s + x.n, 0)
  return (
    <Card titulo="Atendimentos por convênio" acao={total > 0 && !carregando && <span style={{ color: 'var(--texto-2)' }}>{nf(total)} no período</span>}>
      {carregando ? <SkeletonBloco altura={180} /> : total === 0 ? (
        <EmptyState icon={PieChart} titulo="Sem atendimentos no período" descricao="A divisão por convênio aparece quando houver consultas agendadas." />
      ) : <Linhas itens={itens.map(x => ({ rotulo: x.label, valor: x.n, apoio: `${Math.round((x.n / total) * 100)}%` }))} />}
    </Card>
  )
}

const CSS = `
.evo-datas { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.evo-com { font-size: 13px; color: var(--texto-3); }
.evo-soma { display: flex; gap: 8px 32px; flex-wrap: wrap; margin: 18px 0 0 40px; }
.evo-soma div { display: flex; gap: 8px; } .evo-soma dt { color: var(--texto-3); } .evo-soma dd { margin: 0; font-weight: 500; font-variant-numeric: tabular-nums; }
@media (max-width: 760px) { .evo-soma { margin-left: 0; } }
`
