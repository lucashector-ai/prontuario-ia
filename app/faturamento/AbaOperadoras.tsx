'use client'
import React, { useEffect, useState } from 'react'
import { Plus, Pencil, Trash2, Upload } from '@/components/icones'
import { AcoesDoCabecalho, Button, IconButton, Modal, Field, Input, Select, Textarea, Badge } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { CONVENIOS } from '@/lib/convenios'
import type { Operadora } from '@/lib/tiss/tipos'
import { validarOperadora, errosDoCampo, type ResultadoValidacao } from '@/lib/tiss/validar'
import type { Faturamento } from './useFaturamento'
import { brl, ErroCampo, estiloErro, PassosFluxo, TussInput, CartaoLista, EsqueletoLista } from './comum'

const COLS = 'minmax(0,1.3fr) minmax(0,.7fr) minmax(0,.8fr) minmax(0,1fr) 80px 72px'
const COLS_PRECO = '120px minmax(0,1fr) 120px 40px'

const VAZIA: Partial<Operadora> = { nome: '', registro_ans: '', codigo_prestador: '', cnes: '9999999', nome_contratado: '', cnpj_operadora: '', prazo_pagamento_dias: 30, versao_tiss: '4.01.00' }

export function AbaOperadoras({ fat, abas }: { fat: Faturamento; abas: React.ReactNode }) {
  const [form, setForm] = useState<Partial<Operadora> | null>(null)
  const [vForm, setVForm] = useState<ResultadoValidacao | null>(null)
  const [selId, setSelId] = useState<string | null>(null)
  const sel = fat.operadoras.find(o => o.id === selId) || fat.operadoras[0]

  useEffect(() => { if (sel) fat.carregarPrecos(sel.id) }, [sel?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function salvar() {
    if (!form) return
    const v = validarOperadora(form)
    setVForm(v)
    if (!v.ok) return
    const r = await fat.salvarOperadora(form)
    if (!r.ok) { notificar(r.mensagem || 'Não foi possível salvar. Confira a conexão e tente de novo.', 'erro'); if (r.erros) setVForm({ ok: false, erros: r.erros, avisos: [] }); return }
    setForm(null)
  }
  async function excluir(o: Operadora) {
    if (!(await confirmar({ titulo: `Excluir ${o.nome}?`, mensagem: 'Se já houver guias, a operadora só é desativada (o histórico fica).', confirmar: 'Excluir', perigo: true }))) return
    fat.excluirOperadora(o.id)
  }
  const e = (c: string) => errosDoCampo(vForm, c)

  const nova = () => { setForm({ ...VAZIA }); setVForm(null) }

  return (
    <>
      <AcoesDoCabecalho>
        {!fat.carregando && fat.operadoras.length > 0 && <Button icon={Plus} onClick={nova}>Nova operadora</Button>}
      </AcoesDoCabecalho>

      <CartaoLista abas={abas}>
        {fat.carregando ? <EsqueletoLista linhas={3} /> : !fat.operadoras.length ? (
          <PassosFluxo atual={1} acao={<Button onClick={nova}>Cadastrar operadora</Button>} />
        ) : (
          <>
            <div className="fat-cab" style={{ gridTemplateColumns: COLS }}>
              <span>Operadora</span><span>Registro ANS</span><span>Seu código</span><span>Prazo de pagamento</span><span>Situação</span><span />
            </div>
            {fat.operadoras.map(o => (
              <div key={o.id} className={`fat-linha clicavel${sel?.id === o.id ? ' selecionada' : ''}`} style={{ gridTemplateColumns: COLS }} onClick={() => setSelId(o.id)}>
                <span className="fat-largo"><button type="button" className="fat-nome" aria-pressed={sel?.id === o.id} title="Ver tabela de preços">{o.nome}</button></span>
                <span><span className="fat-rotulo">Registro ANS</span>{o.registro_ans}</span>
                <span><span className="fat-rotulo">Seu código</span>{o.codigo_prestador || 'Não informado'}</span>
                <span><span className="fat-rotulo">Prazo de pagamento</span>{o.prazo_pagamento_dias || 30} dias</span>
                <span><span className="fat-rotulo">Situação</span>{o.ativo === false ? <Badge dot>Inativa</Badge> : <Badge tone="success" dot>Ativa</Badge>}</span>
                <span onClick={(ev) => ev.stopPropagation()} className="fat-acoes" style={{ gap: 2, flexWrap: 'nowrap' }}>
                  <IconButton icon={Pencil} size={32} title="Editar" aria-label={`Editar ${o.nome}`} onClick={() => { setForm({ ...o }); setVForm(null) }} />
                  <IconButton icon={Trash2} size={32} title="Excluir" aria-label={`Excluir ${o.nome}`} onClick={() => excluir(o)} />
                </span>
              </div>
            ))}
            <p style={{ margin: 0, padding: '14px 8px 10px', fontSize: 13, color: 'var(--texto-3)' }}>Esses dados estão no contrato ou no portal do prestador de cada operadora.</p>
          </>
        )}
      </CartaoLista>
      {!fat.carregando && sel && <TabelaPrecos key={sel.id} fat={fat} op={sel} />}

      {form && (
        <Modal titulo={form.id ? `Editar ${form.nome}` : 'Nova operadora'} onClose={() => setForm(null)} largura={560}
          rodape={<><Button variant="secondary" onClick={() => setForm(null)}>Cancelar</Button><Button onClick={salvar}>Salvar</Button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <Field label="Operadora">
              <Input list="tiss-convenios" value={form.nome || ''} onChange={(ev) => setForm({ ...form, nome: ev.target.value })} style={estiloErro(e('nome').length > 0)} placeholder="Ex.: Unimed" />
              <datalist id="tiss-convenios">{CONVENIOS.filter(c => c !== 'Particular' && c !== 'Outro').map(c => <option key={c} value={c} />)}</datalist>
              <ErroCampo msgs={e('nome')} />
            </Field>
            <Field label="Registro ANS" hint="6 dígitos, na carteirinha ou no site da ANS">
              <Input className="mono" maxLength={6} value={form.registro_ans || ''} onChange={(ev) => setForm({ ...form, registro_ans: ev.target.value.replace(/\D/g, '') })} style={estiloErro(e('registro_ans').length > 0)} />
              <ErroCampo msgs={e('registro_ans')} />
            </Field>
            <Field label="Código do prestador na operadora" hint="Seu código no credenciamento">
              <Input className="mono" maxLength={14} value={form.codigo_prestador || ''} onChange={(ev) => setForm({ ...form, codigo_prestador: ev.target.value })} style={estiloErro(e('codigo_prestador').length > 0)} />
              <ErroCampo msgs={e('codigo_prestador')} />
            </Field>
            <Field label="CNES do prestador" hint="9999999 se não possuir">
              <Input className="mono" maxLength={7} value={form.cnes || ''} onChange={(ev) => setForm({ ...form, cnes: ev.target.value.replace(/\D/g, '') })} style={estiloErro(e('cnes').length > 0)} />
              <ErroCampo msgs={e('cnes')} />
            </Field>
            <Field label="Nome do contratado (razão social)" style={{ gridColumn: '1 / -1' }}>
              <Input value={form.nome_contratado || ''} onChange={(ev) => setForm({ ...form, nome_contratado: ev.target.value })} />
            </Field>
            <Field label="CNPJ da operadora (opcional)">
              <Input className="mono" value={form.cnpj_operadora || ''} onChange={(ev) => setForm({ ...form, cnpj_operadora: ev.target.value })} />
            </Field>
            <Field label="Prazo de pagamento (dias)">
              <Input type="number" min={1} value={form.prazo_pagamento_dias ?? ''} onChange={(ev) => setForm({ ...form, prazo_pagamento_dias: Number(ev.target.value) || null })} />
            </Field>
            <Field label="Versão TISS">
              <Select value={form.versao_tiss || '4.01.00'} onChange={(ev) => setForm({ ...form, versao_tiss: ev.target.value })}>
                <option value="4.01.00">4.01.00</option>
              </Select>
            </Field>
            {form.id && (
              <Field label="Situação">
                <Select value={form.ativo === false ? 'n' : 's'} onChange={(ev) => setForm({ ...form, ativo: ev.target.value === 's' })}>
                  <option value="s">Ativa</option><option value="n">Inativa</option>
                </Select>
              </Field>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}

function TabelaPrecos({ fat, op }: { fat: Faturamento; op: Operadora }) {
  const itens = fat.precos[op.id]
  const [novo, setNovo] = useState({ codigo_tuss: '', descricao: '', valor: '' })
  const [importar, setImportar] = useState(false)
  const [csv, setCsv] = useState('')
  const [resultado, setResultado] = useState<{ importados: number; ignorados: Array<{ linha: number; motivo: string }> } | null>(null)

  async function adicionar() {
    const valor = Number(String(novo.valor).replace(',', '.'))
    if (!/^\d{8}$/.test(novo.codigo_tuss)) { notificar('O código TUSS tem 8 dígitos. Confira e tente de novo.', 'erro'); return }
    if (!(valor > 0)) { notificar('Informe um valor maior que zero.', 'erro'); return }
    const r = await fat.salvarPreco(op.id, { codigo_tuss: novo.codigo_tuss, descricao: novo.descricao || novo.codigo_tuss, valor })
    if (r.ok) setNovo({ codigo_tuss: '', descricao: '', valor: '' })
  }
  async function enviarCsv() {
    const r = await fat.importarCsv(op.id, csv)
    if (!r) return
    setResultado(r)
    if (r.importados) notificar(r.importados === 1 ? '1 preço importado' : `${r.importados} preços importados`)
  }

  return (
    <section className="fat-cartao" aria-label={`Tabela de preços de ${op.nome}`}>
      <div className="fat-topo" style={{ paddingLeft: 8 }}>
        <h2 className="fat-tit">Tabela de preços de {op.nome}</h2>
        <div className="fat-filtros"><Button size="sm" variant="secondary" icon={Upload} onClick={() => { setImportar(true); setResultado(null); setCsv('') }}>Importar planilha</Button></div>
      </div>
      <div className="fat-cab" style={{ gridTemplateColumns: COLS_PRECO }}>
        <span>Código TUSS</span><span>Descrição</span><span className="fat-num">Valor</span><span />
      </div>
      {!itens ? <div style={{ paddingTop: 10 }}><EsqueletoLista linhas={3} /></div>
        : itens.length === 0 ? <p className="fat-vazio">Nenhum preço ainda. Cadastre ao menos a consulta (10101012) para as guias virem com valor.</p>
          : itens.map(i => (
            <div key={i.id} className="fat-linha" style={{ gridTemplateColumns: COLS_PRECO }}>
              <span><span className="fat-rotulo">Código TUSS</span>{i.codigo_tuss}</span>
              <span className="fat-largo forte">{i.descricao}</span>
              <span className="fat-num forte"><span className="fat-rotulo" style={{ fontWeight: 400 }}>Valor</span>{brl(i.valor)}</span>
              <IconButton icon={Trash2} size={32} title="Remover" aria-label={`Remover ${i.descricao}`} onClick={async () => {
                if (await confirmar({ titulo: 'Remover este preço?', mensagem: `${i.codigo_tuss}, ${i.descricao}`, confirmar: 'Remover', perigo: true })) fat.excluirPreco(op.id, i.id)
              }} />
            </div>
          ))}
      <form className="fat-novo" onSubmit={(ev) => { ev.preventDefault(); adicionar() }}>
        <TussInput codigo={novo.codigo_tuss} extras={[]} onDigitar={(c) => setNovo(n => ({ ...n, codigo_tuss: c }))}
          onEscolher={(t) => setNovo(n => ({ ...n, codigo_tuss: t.codigo, descricao: t.descricao }))} />
        <Input aria-label="Descrição" placeholder="Descrição" value={novo.descricao} onChange={(ev) => setNovo({ ...novo, descricao: ev.target.value })} style={{ minWidth: 0 }} />
        <Input aria-label="Valor em reais" placeholder="Valor (R$)" type="number" min={0} step="0.01" value={novo.valor} onChange={(ev) => setNovo({ ...novo, valor: ev.target.value })} />
        <Button type="submit" variant="secondary" style={{ height: 38 }}>Adicionar</Button>
      </form>

      {importar && (
        <Modal titulo={`Importar preços de ${op.nome}`} onClose={() => setImportar(false)} largura={560}
          rodape={<><Button variant="secondary" onClick={() => setImportar(false)}>Fechar</Button><Button disabled={!csv.trim()} onClick={enviarCsv}>Importar</Button></>}>
          <p style={{ fontSize: 13.5, color: 'var(--texto-2)', margin: '0 0 12px', lineHeight: 1.5 }}>
            Uma linha por item no formato <span className="mono">codigo;descricao;valor</span>. Aceita cabeçalho e vírgula decimal. Códigos já cadastrados têm o preço atualizado.
          </p>
          <input type="file" accept=".csv,.txt" aria-label="Arquivo CSV" style={{ fontSize: 12.5, marginBottom: 10 }} onChange={async (ev) => {
            const f = ev.target.files?.[0]
            if (!f) return
            const buf = await f.arrayBuffer()
            let txt = new TextDecoder('utf-8').decode(buf)
            if (txt.includes('�')) txt = new TextDecoder('iso-8859-1').decode(buf) // planilhas do Excel em Latin-1
            setCsv(txt)
          }} />
          <Textarea rows={8} className="mono" value={csv} onChange={(ev) => setCsv(ev.target.value)}
            placeholder={'codigo;descricao;valor\n10101012;Consulta em consultório;150,00\n40304361;Hemograma completo;15,80'} style={{ fontSize: 12.5 }} />
          {resultado && (
            <div role="status" style={{ marginTop: 12, fontSize: 13, color: 'var(--texto-2)' }}>
              <Badge tone="success" dot>{resultado.importados === 1 ? '1 preço importado' : `${resultado.importados} preços importados`}</Badge>
              {resultado.ignorados.length > 0 && <>
                <div style={{ marginTop: 4 }}><Badge tone="danger" dot>{resultado.ignorados.length === 1 ? '1 linha não entrou' : `${resultado.ignorados.length} linhas não entraram`}</Badge></div>
                <ul style={{ margin: '6px 0 0', padding: 0, listStyle: 'none', maxHeight: 120, overflowY: 'auto', lineHeight: 1.6 }}>
                  {resultado.ignorados.slice(0, 30).map(i => <li key={i.linha}>Linha {i.linha}: {i.motivo}</li>)}
                </ul>
              </>}
            </div>
          )}
        </Modal>
      )}
    </section>
  )
}
