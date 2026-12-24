'use client'
import React, { useEffect, useMemo, useState } from 'react'
import { Wallet, CircleSlash, Clock, Gavel } from '@/components/icones'
import { Button, Modal, Field, Input, Textarea, SegmentedControl, Chip } from '@/components/ui'
import { Numero, Numeros } from '@/components/relatorios/comuns'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { ConvenioBadge } from '@/components/ConvenioBadge'
import type { Guia } from '@/lib/tiss/tipos'
import { copiarTexto } from '@/lib/copiar'
import { statusRetorno } from '@/lib/tiss/lotes'
import type { Faturamento } from './useFaturamento'
import { brl, dataBR, StatusGuiaBadge, PassosFluxo, CartaoLista, EsqueletoLista, AcaoLinha, RodapeLista } from './comum'

const MOTIVOS = [
  'Carteirinha inválida ou vencida', 'Procedimento sem autorização prévia', 'Valor acima da tabela negociada',
  'Prazo de apresentação excedido', 'Guia em duplicidade', 'Falta de assinatura do beneficiário',
]
type Filtro = 'aguardando' | 'glosas' | 'recursos' | 'pagas' | 'todas'

/** Modelos de justificativa por motivo de glosa (ponto de partida, a clínica completa). */
const JUSTIFICATIVAS: Record<string, string> = {
  'Carteirinha inválida ou vencida': 'O beneficiário estava com a carteirinha ativa na data do atendimento, conforme consulta de elegibilidade. Segue cópia da carteirinha e do comprovante de elegibilidade.',
  'Procedimento sem autorização prévia': 'O procedimento foi realizado em caráter de urgência/conforme autorização nº ____, emitida em __/__/____. Segue cópia da autorização.',
  'Valor acima da tabela negociada': 'O valor cobrado segue a tabela vigente do contrato (versão __/____), item ____. Segue cópia da tabela contratada.',
  'Prazo de apresentação excedido': 'A guia foi apresentada dentro do prazo contratual, no lote nº ____, protocolo ____, em __/__/____.',
  'Guia em duplicidade': 'Não há duplicidade: trata-se de atendimento distinto, realizado em __/__/____, com guia própria nº ____.',
  'Falta de assinatura do beneficiário': 'Segue a guia com a assinatura do beneficiário / termo de comparecimento assinado.',
}
const DIA_MS = 86400000
const somarDias = (iso: string, n: number) => new Date(new Date(iso).getTime() + n * DIA_MS).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const diasAte = (data: string) => Math.ceil((new Date(data + 'T23:59:59-03:00').getTime() - Date.now()) / DIA_MS)
const NOME_RESULTADO: Record<string, string> = { aceito: 'Recurso aceito', parcial: 'Recurso aceito em parte', negado: 'Recurso negado' }
const guias = (n: number) => `${n} guia${n === 1 ? '' : 's'}`
const VAZIO: Record<Filtro, string> = {
  aguardando: 'Nenhuma guia esperando resposta da operadora.', glosas: 'Nenhuma guia com glosa.', recursos: 'Nenhum recurso em andamento.',
  pagas: 'Nenhuma guia paga ainda.', todas: 'Nenhuma guia enviada ainda.',
}

export function AbaRecebimentos({ fat, abas, abrirGuia, recorrer }: {
  fat: Faturamento; abas: React.ReactNode; abrirGuia: (g: Guia) => void; recorrer?: Guia | null
}) {
  const [filtro, setFiltro] = useState<Filtro>(recorrer ? 'glosas' : 'aguardando')
  const [ret, setRet] = useState<Guia | null>(null)
  const [pago, setPago] = useState('')
  const [motivo, setMotivo] = useState('')
  const [rec, setRec] = useState<Guia | null>(null)
  const [recPrazo, setRecPrazo] = useState('')
  const [recTexto, setRecTexto] = useState('')
  const [recProtocolo, setRecProtocolo] = useState('')
  const [recRes, setRecRes] = useState<'aceito' | 'parcial' | 'negado' | null>(null)
  const [recValor, setRecValor] = useState('')

  const mes = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 7)
  const doMes = fat.guias.filter(g => (g.retorno_em || '').slice(0, 7) === mes)
  const aguardando = fat.guias.filter(g => g.status === 'enviada')
  const lotesMap = useMemo(() => Object.fromEntries(fat.lotes.map(l => [l.id, l])), [fat.lotes])

  const previsao = (g: Guia) => {
    const l = g.lote_id ? lotesMap[g.lote_id] : null
    if (!l?.enviado_em) return null
    const d = new Date(l.enviado_em)
    d.setDate(d.getDate() + (Number(fat.opMap[g.operadora_id]?.prazo_pagamento_dias) || 30))
    return d.toISOString().slice(0, 10)
  }
  const hoje = new Date().toISOString().slice(0, 10)

  const lista = fat.guias.filter(g =>
    filtro === 'aguardando' ? g.status === 'enviada'
      : filtro === 'glosas' ? g.status === 'glosada' || g.status === 'paga_parcial'
      : filtro === 'recursos' ? g.recurso?.status === 'em_recurso'
        : filtro === 'pagas' ? g.status === 'paga'
          : ['enviada', 'paga', 'glosada', 'paga_parcial'].includes(g.status))

  const abrirRetorno = (g: Guia) => { setRet(g); setPago(String(g.valor_pago ?? g.valor_total)); setMotivo(g.motivo_glosa || '') }
  const valorPago = Number(String(pago).replace(',', '.'))
  const calc = ret ? statusRetorno(ret.valor_total, isFinite(valorPago) ? valorPago : 0) : null

  async function salvarRetorno() {
    if (!ret) return
    if (!isFinite(valorPago) || valorPago < 0) { notificar('Informe o valor pago. Use 0 se nada foi pago.', 'erro'); return }
    if (valorPago > ret.valor_total + 0.001) { notificar('O valor pago não pode ser maior que o valor da guia.', 'erro'); return }
    const r = await fat.registrarRetorno(ret, valorPago, motivo)
    if (!r.ok) { notificar(r.mensagem || 'Não foi possível concluir. Confira os dados e tente de novo.', 'erro'); return }
    setRet(null)
  }
  async function reapresentar(g: Guia) {
    if (!(await confirmar({
      titulo: 'Reapresentar valor glosado?',
      mensagem: `Cria uma nova guia em rascunho com ${brl(g.valor_glosado)} da guia ${g.numero_guia_prestador}, para corrigir e incluir num novo lote. O recurso formal à operadora é feito no portal dela.`,
      confirmar: 'Criar guia',
    }))) return
    const r = await fat.reapresentar(g)
    if (r.ok && r.guia) abrirGuia(r.guia)
    else notificar(r.mensagem || 'Não foi possível concluir. Confira os dados e tente de novo.', 'erro')
  }

  const emRecurso = fat.guias.filter(g => g.recurso?.status === 'em_recurso')
  const abrirRecurso = (g: Guia) => {
    setRec(g); setRecRes(null); setRecValor('')
    setRecPrazo(g.recurso?.prazo || somarDias(g.retorno_em || new Date().toISOString(), 30))
    setRecTexto(g.recurso?.justificativa || JUSTIFICATIVAS[g.motivo_glosa || ''] || '')
    setRecProtocolo(g.recurso?.protocolo || '')
  }
  // Veio de "Recorrer" na lista de guias
  useEffect(() => { if (recorrer) abrirRecurso(recorrer) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  async function salvarRecurso() {
    if (!rec) return
    const r = recRes
      ? await fat.salvarRecurso(rec, { acao: 'recurso_resultado', resultado: recRes, valor_recuperado: Number(String(recValor).replace(',', '.')) || 0 })
      : await fat.salvarRecurso(rec, { acao: 'recurso', prazo: recPrazo, justificativa: recTexto, protocolo: recProtocolo })
    if (!r.ok) { notificar(r.mensagem || 'Não foi possível salvar. Confira os dados e tente de novo.', 'erro'); return }
    setRec(null)
  }

  const temEnvio = fat.guias.some(g => ['enviada', 'paga', 'glosada', 'paga_parcial'].includes(g.status))

  const soma = (l: Guia[], f: (g: Guia) => number | null | undefined) => l.reduce((t, g) => t + (Number(f(g)) || 0), 0)
  const glosadoMes = soma(doMes, g => g.valor_glosado)
  const comRetorno = soma(doMes, g => g.valor_total)

  /** Linha de apoio sob o nome: recurso, motivo da glosa ou previsão de pagamento. */
  function apoio(g: Guia): { texto: string; cor?: string } | null {
    if (g.recurso) {
      if (g.recurso.status !== 'em_recurso') {
        return { texto: `${NOME_RESULTADO[g.recurso.status]}${g.recurso.valor_recuperado ? `, ${brl(g.recurso.valor_recuperado)} recuperado` : ''}`, cor: g.recurso.status === 'negado' ? 'var(--erro)' : 'var(--ok)' }
      }
      const d = diasAte(g.recurso.prazo)
      const falta = d < 0 ? ' (vencido)' : d === 0 ? ' (hoje)' : d === 1 ? ' (amanhã)' : d <= 5 ? ` (${d} dias)` : ''
      return { texto: `Em recurso, prazo ${dataBR(g.recurso.prazo)}${falta}`, cor: d <= 5 ? 'var(--erro)' : undefined }
    }
    if (g.motivo_glosa && (g.status === 'glosada' || g.status === 'paga_parcial')) return { texto: g.motivo_glosa }
    const prev = previsao(g)
    if (!prev || g.status !== 'enviada') return null
    return prev < hoje ? { texto: `Pagamento previsto para ${dataBR(prev)}, ainda sem retorno`, cor: 'var(--atencao)' } : { texto: `Previsão de pagamento ${dataBR(prev)}` }
  }

  return (
    <>
      <Numeros>
        <Numero label="Recebido no mês" icon={Wallet} carregando={fat.carregando} valor={brl(soma(doMes, g => g.valor_pago))} apoio={`${doMes.length} retorno${doMes.length === 1 ? '' : 's'} registrado${doMes.length === 1 ? '' : 's'}`} />
        <Numero label="Aguardando retorno" icon={Clock} carregando={fat.carregando} valor={brl(soma(aguardando, g => g.valor_total))} apoio={`${guias(aguardando.length)} enviada${aguardando.length === 1 ? '' : 's'}`} />
        <Numero label="Glosado no mês" icon={CircleSlash} carregando={fat.carregando} valor={brl(glosadoMes)} apoio={comRetorno ? `${Math.round(glosadoMes / comRetorno * 100)}% do valor com retorno` : 'Nenhum retorno no mês'} />
        <Numero label="Em recurso" icon={Gavel} carregando={fat.carregando} valor={brl(soma(emRecurso, g => g.valor_glosado))} apoio={emRecurso.length ? `${guias(emRecurso.length)} aguardando resposta` : 'Nenhum recurso aberto'} />
      </Numeros>

      <CartaoLista abas={abas} filtros={!fat.carregando && temEnvio && (
        <SegmentedControl<Filtro> value={filtro} onChange={setFiltro} options={[
          { value: 'aguardando', label: 'Aguardando' }, { value: 'glosas', label: 'Glosas' },
          { value: 'recursos', label: 'Em recurso' }, { value: 'pagas', label: 'Pagas' }, { value: 'todas', label: 'Todas' },
        ]} />
      )}>
        {fat.carregando ? <EsqueletoLista /> : !temEnvio ? (
          <PassosFluxo atual={!fat.operadoras.length ? 1 : fat.lotes.length ? 4 : fat.guias.length ? 3 : 2} />
        ) : (
          <>
            <div className="fat-cab fat-r">
              <span>Guia</span><span>Paciente</span><span>Convênio</span><span className="fat-num">Valor</span><span className="fat-num fat-medio">Pago</span><span>Situação</span><span />
            </div>
            {lista.length === 0 && <p className="fat-vazio">{VAZIO[filtro]}</p>}
            {lista.map(g => {
              const a = apoio(g)
              const glosa = g.status === 'glosada' || g.status === 'paga_parcial'
              return (
                <div key={g.id} className="fat-linha fat-r clicavel" style={{ minHeight: 52 }} onClick={() => abrirGuia(g)}>
                  <span className="fat-esconde-mobile">{g.numero_guia_prestador}</span>
                  <span className="fat-largo">
                    <button type="button" className="fat-nome">{g.nome_beneficiario}</button>
                    {a && <small style={{ color: a.cor }}>{a.texto}</small>}
                  </span>
                  <span><span className="fat-rotulo">Convênio</span><ConvenioBadge convenio={fat.opMap[g.operadora_id]?.nome} style={{ fontSize: 13.5 }} /></span>
                  <span className="fat-num forte"><span className="fat-rotulo" style={{ fontWeight: 400 }}>Valor</span>{brl(g.valor_total)}</span>
                  <span className="fat-num fat-medio"><span className="fat-rotulo">Pago</span>{g.valor_pago == null ? <span style={{ color: 'var(--texto-3)' }}>Sem retorno</span> : brl(g.valor_pago)}</span>
                  <span><span className="fat-rotulo">Situação</span><StatusGuiaBadge status={g.status} /></span>
                  <span className="fat-acoes" onClick={(e) => e.stopPropagation()}>
                    {glosa && !g.recurso && <AcaoLinha onClick={() => reapresentar(g)}>Reapresentar</AcaoLinha>}
                    <AcaoLinha onClick={() => abrirRetorno(g)}>{g.status === 'enviada' ? 'Registrar retorno' : 'Corrigir'}</AcaoLinha>
                    {glosa && (!g.recurso || g.recurso.status === 'em_recurso') && <AcaoLinha onClick={() => abrirRecurso(g)}>{g.recurso ? 'Recurso' : 'Recorrer'}</AcaoLinha>}
                  </span>
                </div>
              )
            })}
            {lista.length > 0 && <RodapeLista n={lista.length} total={soma(lista, g => g.valor_total)} />}
          </>
        )}
      </CartaoLista>

      {rec && (
        <Modal titulo={`Recurso da guia ${rec.numero_guia_prestador}`} onClose={() => setRec(null)} largura={540}
          rodape={<><Button variant="secondary" onClick={() => setRec(null)}>Cancelar</Button><Button onClick={salvarRecurso}>{recRes ? 'Registrar resultado' : rec.recurso ? 'Salvar' : 'Abrir recurso'}</Button></>}>
          <p style={{ fontSize: 13.5, lineHeight: 1.5, color: 'var(--texto-2)', margin: '0 0 16px' }}>
            {rec.nome_beneficiario}, {fat.opMap[rec.operadora_id]?.nome}. Valor glosado: <b style={{ fontWeight: 600, color: 'var(--texto)' }}>{brl(rec.valor_glosado)}</b>.{rec.motivo_glosa ? ` Motivo: ${rec.motivo_glosa}.` : ''}
          </p>
          {!recRes ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
                <Field label="Prazo para recorrer" hint="Confira no contrato com a operadora">
                  <Input type="date" value={recPrazo} onChange={(e) => setRecPrazo(e.target.value)} />
                </Field>
                <Field label="Protocolo (opcional)" hint="Número dado pela operadora">
                  <Input value={recProtocolo} onChange={(e) => setRecProtocolo(e.target.value)} placeholder="Ex.: 2026001234" />
                </Field>
              </div>
              <Field label="Justificativa" hint="Explique por que a glosa deve ser revista e liste os documentos anexados">
                <Textarea rows={5} value={recTexto} onChange={(e) => setRecTexto(e.target.value)} />
              </Field>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Button size="sm" variant="ghost" onClick={() => copiarTexto(recTexto, 'Justificativa copiada')}>Copiar justificativa</Button>
              </div>
            </div>
          ) : null}
          {rec.recurso?.status === 'em_recurso' && (
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--linha)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span style={{ fontSize: 13.5, fontWeight: 500 }}>A operadora respondeu?</span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {(['aceito', 'parcial', 'negado'] as const).map(x => (
                  <Chip key={x} ativo={recRes === x} onClick={() => setRecRes(recRes === x ? null : x)}>{x === 'aceito' ? 'Aceitou tudo' : x === 'parcial' ? 'Aceitou em parte' : 'Negou'}</Chip>
                ))}
              </div>
              {recRes === 'parcial' && (
                <Field label="Valor recuperado (R$)">
                  <Input type="number" min={0} step="0.01" value={recValor} onChange={(e) => setRecValor(e.target.value)} />
                </Field>
              )}
            </div>
          )}
        </Modal>
      )}

      {ret && (
        <Modal titulo={`Retorno da guia ${ret.numero_guia_prestador}`} onClose={() => setRet(null)} largura={500}
          rodape={<><Button variant="secondary" onClick={() => setRet(null)}>Cancelar</Button><Button onClick={salvarRetorno}>Salvar retorno</Button></>}>
          <p style={{ fontSize: 13.5, lineHeight: 1.5, color: 'var(--texto-2)', margin: '0 0 16px' }}>
            {ret.nome_beneficiario}, {fat.opMap[ret.operadora_id]?.nome}. Valor da guia: <b style={{ fontWeight: 600, color: 'var(--texto)' }}>{brl(ret.valor_total)}</b>.
          </p>
          <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
            <Chip ativo={valorPago === ret.valor_total} onClick={() => setPago(String(ret.valor_total))}>Pago integral</Chip>
            <Chip ativo={valorPago === 0} onClick={() => setPago('0')}>Glosa total</Chip>
          </div>
          <Field label="Valor pago pela operadora (R$)" hint="Conforme o demonstrativo de pagamento">
            <Input type="number" min={0} step="0.01" value={pago} onChange={(e) => setPago(e.target.value)} autoFocus />
          </Field>
          {calc && calc.valor_glosado > 0 && (
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span aria-live="polite" style={{ fontSize: 13.5, color: 'var(--erro)', fontWeight: 500 }}>Glosa {calc.status === 'glosada' ? 'total' : 'parcial'} de {brl(calc.valor_glosado)}</span>
              <Field label="Motivo da glosa">
                <Textarea rows={2} value={motivo} placeholder="Código e descrição do demonstrativo" onChange={(e) => setMotivo(e.target.value)} />
              </Field>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {MOTIVOS.map(m => <Chip key={m} ativo={motivo === m} onClick={() => setMotivo(m)}>{m}</Chip>)}
              </div>
            </div>
          )}
        </Modal>
      )}
    </>
  )
}
