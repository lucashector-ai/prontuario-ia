'use client'
import React, { useMemo, useState } from 'react'
import { FileText, Layers, Send, CircleSlash, Plus } from '@/components/icones'
import { AcoesDoCabecalho, Button, Card, Select, SearchInput, Checkbox, Badge } from '@/components/ui'
import { Numero, Numeros } from '@/components/relatorios/comuns'
import { notificar } from '@/components/ui/dialogos'
import { ConvenioBadge } from '@/components/ConvenioBadge'
import type { Guia, StatusGuia } from '@/lib/tiss/tipos'
import { STATUS_GUIA, competenciaDe } from '@/lib/tiss/tipos'
import type { Faturamento, Pendente } from './useFaturamento'
import { brl, dataBR, competenciaBR, StatusGuiaBadge, PassosFluxo, CartaoLista, EsqueletoLista, AcaoLinha, RodapeLista } from './comum'

const guias = (n: number) => `${n} guia${n === 1 ? '' : 's'}`
const procedimento = (g: Guia) => {
  const [p, ...resto] = g.procedimentos || []
  return p ? `${p.descricao || p.codigo_tuss}${resto.length ? ` e mais ${resto.length}` : ''}` : 'Sem procedimento'
}

export function AbaGuias({ fat, abas, abrirGuia, irPara, recorrer }: {
  fat: Faturamento; abas: React.ReactNode; abrirGuia: (g: Guia) => void; irPara: (aba: string) => void; recorrer: (g: Guia) => void
}) {
  const [busca, setBusca] = useState('')
  const [fOp, setFOp] = useState('')
  const [fStatus, setFStatus] = useState<string>('')
  const [fComp, setFComp] = useState('')
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [gerando, setGerando] = useState(false)

  const mesAtual = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 7)
  const soma = (l: Guia[], f: (g: Guia) => number = g => Number(g.valor_total) || 0) => l.reduce((s, g) => s + f(g), 0)
  const kpi = useMemo(() => {
    const G = fat.guias
    const aFaturar = G.filter(g => g.status === 'rascunho' || g.status === 'pronta')
    const emLote = G.filter(g => g.status === 'em_lote')
    const enviadas = G.filter(g => g.status === 'enviada')
    const glosadasMes = G.filter(g => (g.retorno_em || '').slice(0, 7) === mesAtual && Number(g.valor_glosado) > 0)
    return { aFaturar, emLote, enviadas, glosado: soma(glosadasMes, g => Number(g.valor_glosado) || 0), nGlosas: glosadasMes.length }
  }, [fat.guias, mesAtual])

  const competencias = useMemo(() => Array.from(new Set(fat.guias.map(g => competenciaDe(g.data_atendimento)))).sort().reverse(), [fat.guias])

  const lista = useMemo(() => {
    const t = busca.trim().toLowerCase()
    return fat.guias.filter(g =>
      (!fOp || g.operadora_id === fOp) &&
      (!fStatus || g.status === fStatus) &&
      (!fComp || competenciaDe(g.data_atendimento) === fComp) &&
      (!t || (g.nome_beneficiario || '').toLowerCase().includes(t) || g.numero_guia_prestador.includes(t) || (g.numero_carteira || '').includes(t)))
  }, [fat.guias, busca, fOp, fStatus, fComp])

  const selecionaveis = lista.filter(g => g.status === 'rascunho' || g.status === 'pronta')
  const selecionadas = fat.guias.filter(g => sel.has(g.id))
  const nProntas = selecionadas.filter(g => g.status === 'pronta').length
  const nRascunho = selecionadas.filter(g => g.status === 'rascunho').length
  const alternar = (id: string) => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const todas = selecionaveis.length > 0 && selecionaveis.every(g => sel.has(g.id))

  async function montar() {
    const r = await fat.montarLote(Array.from(sel))
    if (!r.ok) { notificar(r.mensagem || 'Não foi possível montar o lote. Confira as guias e tente de novo.', 'erro'); return }
    setSel(new Set())
    irPara('lotes')
  }
  async function prontas() {
    const falhas = await fat.marcarProntas(Array.from(sel))
    setSel(new Set(falhas.map(f => f.id)))
    if (falhas.length === 1) abrirGuia(fat.guias.find(g => g.id === falhas[0].id) || falhas[0])
    else if (!falhas.length) notificar('Guias prontas para lote')
  }
  async function gerarTodas(lista: Pendente[]) {
    setGerando(true)
    let ok = 0
    const erros: string[] = []
    for (const p of lista) {
      const r = await fat.gerarDaConsulta(p)
      if (r.ok) ok++
      else if (r.mensagem && !erros.includes(r.mensagem)) erros.push(r.mensagem)
    }
    setGerando(false)
    if (ok) notificar(ok === 1 ? 'Guia gerada em rascunho' : `${ok} guias geradas em rascunho`)
    if (erros.length) notificar(erros[0], 'erro')
  }

  const semOperadora = fat.operadoras.length === 0

  const filtrando = !!(busca || fOp || fStatus || fComp)

  return (
    <>
      <AcoesDoCabecalho>
        {!fat.carregando && !semOperadora && <Button icon={Plus} onClick={() => abrirGuia(fat.novaGuia(fOp || undefined))}>Nova guia</Button>}
      </AcoesDoCabecalho>

      <Numeros>
        <Numero label="A faturar" icon={FileText} carregando={fat.carregando} valor={brl(soma(kpi.aFaturar))} apoio={`${guias(kpi.aFaturar.length)} em rascunho ou prontas`} />
        <Numero label="Em lote" icon={Layers} carregando={fat.carregando} valor={brl(soma(kpi.emLote))} apoio={`${guias(kpi.emLote.length)} para enviar`} />
        <Numero label="Enviadas" icon={Send} carregando={fat.carregando} valor={brl(soma(kpi.enviadas))} apoio={`${guias(kpi.enviadas.length)} sem resposta da operadora`} />
        <Numero label="Glosado no mês" icon={CircleSlash} carregando={fat.carregando} valor={brl(kpi.glosado)} apoio={kpi.nGlosas ? `${guias(kpi.nGlosas)} com glosa` : 'Nenhuma glosa'} />
      </Numeros>

      {fat.pendentes.length > 0 && !semOperadora && (
        <Card titulo="Consultas de convênio sem guia" padding="14px 20px 8px"
          acao={<Button size="sm" variant="secondary" disabled={gerando} onClick={() => gerarTodas(fat.pendentes)}>{gerando ? 'Gerando' : `Gerar ${fat.pendentes.length === 1 ? 'a guia' : `as ${fat.pendentes.length} guias`}`}</Button>}>
          {fat.pendentes.slice(0, 5).map(p => (
            <div key={p.consulta_id} className="fat-linha" style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr) 100px 140px 90px', padding: '5px 0' }}>
              <span className="forte corta">{p.paciente}</span>
              <span><ConvenioBadge convenio={p.convenio} /></span>
              <span>{dataBR(p.data)}</span>
              <span>{!p.carteira && <Badge tone="warning" dot>Sem carteirinha</Badge>}</span>
              <span className="fat-acoes">
                <AcaoLinha disabled={gerando} aria-label={`Gerar guia de ${p.paciente}`} onClick={async () => {
                  const r = await fat.gerarDaConsulta(p)
                  if (r.ok && r.guia) abrirGuia(r.guia)
                  else notificar(r.mensagem || 'Não foi possível gerar a guia. Tente de novo.', 'erro')
                }}>Gerar guia</AcaoLinha>
              </span>
            </div>
          ))}
          {fat.pendentes.length > 5 && <p style={{ margin: 0, padding: '12px 0 8px', fontSize: 13, color: 'var(--texto-3)' }}>E mais {fat.pendentes.length - 5}.</p>}
        </Card>
      )}

      <CartaoLista abas={abas} filtros={!fat.carregando && fat.guias.length > 0 && (
        <>
          <SearchInput value={busca} onChange={setBusca} placeholder="Buscar paciente ou guia" style={{ width: 230 }} />
          <Select aria-label="Operadora" value={fOp} onChange={(e) => setFOp(e.target.value)} style={{ width: 150 }}>
            <option value="">Todo convênio</option>
            {fat.operadoras.map(o => <option key={o.id} value={o.id}>{o.nome}</option>)}
          </Select>
          <Select aria-label="Situação" value={fStatus} onChange={(e) => setFStatus(e.target.value)} style={{ width: 130 }}>
            <option value="">Toda situação</option>
            {(Object.keys(STATUS_GUIA) as StatusGuia[]).map(s => <option key={s} value={s}>{STATUS_GUIA[s].label}</option>)}
          </Select>
          <Select aria-label="Mês do atendimento" value={fComp} onChange={(e) => setFComp(e.target.value)} style={{ width: 112 }}>
            <option value="">Todo mês</option>
            {competencias.map(c => <option key={c} value={c}>{competenciaBR(c)}</option>)}
          </Select>
        </>
      )}>
        {fat.carregando ? <EsqueletoLista /> : fat.guias.length === 0 ? (
          <PassosFluxo atual={semOperadora ? 1 : 2} acao={semOperadora
            ? <Button onClick={() => irPara('operadoras')}>Cadastrar operadora</Button>
            : <Button variant="secondary" onClick={() => abrirGuia(fat.novaGuia())}>Criar a primeira guia</Button>} />
        ) : (
          <>
            {sel.size > 0 && (
              <div className="fat-selecao" role="status">
                <b>{sel.size} selecionada{sel.size > 1 ? 's' : ''}</b>
                <span>{nProntas} pronta{nProntas === 1 ? '' : 's'}, {nRascunho} em rascunho</span>
                <span style={{ flex: 1 }} />
                <Button size="sm" variant="ghost" onClick={() => setSel(new Set())}>Limpar</Button>
                {nRascunho > 0 && <Button size="sm" variant="secondary" onClick={prontas}>Conferir e marcar prontas</Button>}
                <Button size="sm" variant="secondary" icon={Layers} disabled={!nProntas} onClick={montar}>Montar lote</Button>
              </div>
            )}
            <div className="fat-cab fat-g">
              <Checkbox rotulo="Marcar todas as guias" checked={todas} onChange={() => setSel(todas ? new Set() : new Set(selecionaveis.map(g => g.id)))} />
              <span>Guia</span><span>Paciente</span><span>Convênio</span><span className="fat-medio">Procedimento</span><span className="fat-num">Valor</span><span>Data</span><span>Situação</span><span />
            </div>
            {lista.length === 0 && (
              <p className="fat-vazio">Nenhuma guia com esses filtros. {filtrando && <AcaoLinha onClick={() => { setBusca(''); setFOp(''); setFStatus(''); setFComp('') }}>Limpar filtros</AcaoLinha>}</p>
            )}
            {lista.map(g => {
              const pode = g.status === 'rascunho' || g.status === 'pronta'
              const glosa = (g.status === 'glosada' || g.status === 'paga_parcial') && !g.recurso
              return (
                <div key={g.id} className={`fat-linha fat-g clicavel${sel.has(g.id) ? ' selecionada' : ''}`} onClick={() => abrirGuia(g)}>
                  <span onClick={(e) => e.stopPropagation()} className="fat-esconde-mobile">
                    {pode ? <Checkbox rotulo={`Marcar guia ${g.numero_guia_prestador}`} checked={sel.has(g.id)} onChange={() => alternar(g.id)} /> : null}
                  </span>
                  <span className="fat-esconde-mobile">{g.numero_guia_prestador}</span>
                  <span className="fat-largo" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {pode && <span className="fat-so-celular" onClick={(e) => e.stopPropagation()}><Checkbox rotulo={`Marcar guia ${g.numero_guia_prestador}`} checked={sel.has(g.id)} onChange={() => alternar(g.id)} /></span>}
                    <span style={{ minWidth: 0 }}>
                      <button type="button" className="fat-nome">{g.nome_beneficiario || 'Sem nome'}</button>
                      {!g.numero_carteira && <small>Sem carteirinha</small>}
                    </span>
                  </span>
                  <span><span className="fat-rotulo">Convênio</span><ConvenioBadge convenio={fat.opMap[g.operadora_id]?.nome} style={{ fontSize: 13.5 }} /></span>
                  <span className="fat-esconde-mobile fat-medio corta" title={procedimento(g)}>{procedimento(g)}</span>
                  <span className="fat-num forte"><span className="fat-rotulo" style={{ fontWeight: 400 }}>Valor</span>{brl(g.valor_total)}</span>
                  <span><span className="fat-rotulo">Data</span>{dataBR(g.data_atendimento)}</span>
                  <span><span className="fat-rotulo">Situação</span><StatusGuiaBadge status={g.status} /></span>
                  <span className={`fat-acoes${g.status === 'rascunho' || glosa ? '' : ' fat-esconde-mobile'}`} onClick={(e) => e.stopPropagation()}>
                    {g.status === 'rascunho' && <AcaoLinha onClick={() => abrirGuia(g)} aria-label={`Completar guia ${g.numero_guia_prestador}`}>Completar</AcaoLinha>}
                    {glosa && <AcaoLinha onClick={() => recorrer(g)} aria-label={`Recorrer da glosa da guia ${g.numero_guia_prestador}`}>Recorrer</AcaoLinha>}
                  </span>
                </div>
              )
            })}
            {lista.length > 0 && <RodapeLista n={lista.length} total={soma(lista)} />}
          </>
        )}
      </CartaoLista>
    </>
  )
}
