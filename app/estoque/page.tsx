'use client'
/**
 * Estoque de insumos: o que falta, o que vence e o que comprar. Entrada como uma nota (vários itens, lote e
 * validade), saída avulsa ou perda, baixa automática pelos procedimentos realizados, lista de compras
 * com o porquê e inventário que gera os ajustes.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronDown, ClipboardCheck, Copy, Download, Minus, Package, Pencil, Plus, Trash2 } from '@/components/icones'
import { Esqueleto, EstiloGestao, ItemSuspenso, MenuLinha } from '@/components/pacientes/base'
import { usePageHeader } from '@/components/shell/header-context'
import { AcoesDoCabecalho, Badge, Button, Card, Chip, Drawer, EmptyState, Field, Icon, IconButton, Input, Modal, SearchInput, Select, Tabs, type BadgeTone } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { ehDemo, avisoDemo } from '@/lib/demo'
import { copiarTexto } from '@/lib/copiar'
import { alertasDoItem, sugestaoReposicao, type Alerta } from '@/lib/estoque/calculos'

type Lote = { id: string; lote: string | null; validade: string | null; saldo: number }
type Item = { id: string; nome: string; unidade: string; estoque_minimo: number; controla_lote: boolean; custo_unitario: number | null; ativo: boolean; saldo: number; proxima_validade: string | null; consumo30: number; lotes: Lote[]; alertas: Alerta[] }
type Mov = { id: string; tipo: string; quantidade: number; falta: number; fornecedor: string | null; motivo: string | null; criado_em: string; item: { nome: string; unidade: string } | null; lote: { lote: string | null; validade: string | null } | null; paciente: { nome: string } | null }
type Repo = { item_id: string; nome: string; unidade: string; saldo: number; sugerido: number; porque: string[] }
type Aba = 'itens' | 'movimentos' | 'reposicao' | 'inventario'

const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const dataBR = (d: string) => new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
const q = (n: number) => (Math.round(Number(n) * 100) / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
const NOME_TIPO: Record<string, string> = { entrada: 'Entrada', baixa_procedimento: 'Baixa do procedimento', saida_avulsa: 'Uso avulso', perda: 'Perda', vencido: 'Vencido', ajuste: 'Ajuste de inventário', estorno: 'Estorno' }
const ALERTA: Record<Alerta, [string, BadgeTone]> = {
  zerado: ['Acabou', 'danger'], vencido: ['Lote vencido', 'danger'], vence_7: ['Vence em até 7 dias', 'danger'], abaixo_minimo: ['Comprar', 'warning'], vence_30: ['Vence em até 30 dias', 'warning'],
}
const ORDEM: Alerta[] = ['zerado', 'vencido', 'vence_7', 'abaixo_minimo', 'vence_30']
const NOVO_ITEM = { unidade: 'un', estoque_minimo: 0, controla_lote: true }

function demoItens(): Item[] {
  const d = (dias: number) => new Date(Date.now() + dias * 864e5).toLocaleDateString('en-CA')
  const it = (id: string, nome: string, unidade: string, minimo: number, lotes: [string, number, number][], consumo30: number): Item => {
    const ls = lotes.map(([lote, dias, saldo], k) => ({ id: id + k, lote, validade: d(dias), saldo }))
    const saldo = ls.reduce((s, l) => s + l.saldo, 0)
    const proxima = ls.map(l => l.validade).sort()[0] || null
    return { id, nome, unidade, estoque_minimo: minimo, controla_lote: true, custo_unitario: null, ativo: true, saldo, proxima_validade: proxima, consumo30, lotes: ls, alertas: alertasDoItem({ saldo, minimo, proximaValidade: proxima }, hoje()) }
  }
  return [
    it('i1', 'Ácido hialurônico 1 ml', 'seringa', 5, [['AH2291', 120, 3]], 14),
    it('i2', 'Toxina botulínica 100U', 'frasco', 4, [['TB771', 5, 2], ['TB802', 200, 6]], 10),
    it('i3', 'Seringa 3 ml', 'un', 50, [['S-01', 400, 180]], 120),
    it('i4', 'Agulha 30G', 'un', 100, [['A30', 300, 60]], 140),
    it('i5', 'Lidocaína 2%', 'frasco', 3, [['LD19', 25, 4]], 3),
    it('i6', 'Luva de procedimento M', 'caixa', 4, [], 6),
    it('i7', 'Gaze estéril', 'pacote', 20, [['GZ5', 500, 45]], 18),
  ]
}

export default function EstoquePage() {
  const demo = typeof window !== 'undefined' && ehDemo()
  const [aba, setAba] = useState<Aba>('itens')
  const [itens, setItens] = useState<Item[] | null>(null)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<'todos' | 'falta' | 'vence'>('todos')
  const [entrada, setEntrada] = useState<string | null>(null) // id do item já escolhido, ou ''
  const [erro, setErro] = useState(false)
  const [novoItem, setNovoItem] = useState<Partial<Item> | null>(null)
  const [saida, setSaida] = useState<Item | 'escolher' | null>(null)

  const carregar = useCallback(async () => {
    if (ehDemo()) { setItens(demoItens()); return }
    try {
      const r = await fetch('/api/estoque'), j = await r.json()
      if (!r.ok) throw new Error(j.error)
      setItens(j.itens || []); setErro(false)
    } catch { setErro(true) }
  }, [])
  useEffect(() => { carregar() }, [carregar])

  async function post(corpo: any, ok?: string) {
    if (ehDemo()) { avisoDemo(); return null }
    try {
      const r = await fetch('/api/estoque', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { notificar(j.error || 'Não deu para salvar. Tente de novo.', 'erro'); return null }
      if (ok) notificar(ok)
      carregar()
      return j
    } catch { notificar('Sem conexão com a internet. Nada foi salvo.', 'erro'); return null }
  }

  const lista = itens || []
  const falta = lista.filter(i => i.alertas.includes('zerado') || i.alertas.includes('abaixo_minimo'))
  const vence = lista.filter(i => i.alertas.some(a => a.startsWith('vence') || a === 'vencido'))
  const visiveis = lista.filter(i => i.nome.toLowerCase().includes(busca.trim().toLowerCase()))
    .filter(i => filtro === 'falta' ? falta.includes(i) : filtro === 'vence' ? vence.includes(i) : true)

  usePageHeader('Estoque', !itens ? undefined : falta.length ? `${falta.length} ${falta.length === 1 ? 'item' : 'itens'} para comprar` : lista.length ? 'Nada para comprar agora' : undefined)

  return (
    <div className="c360-pagina gc">
      <EstiloGestao /><style dangerouslySetInnerHTML={{ __html: CSS }} />
      <AcoesDoCabecalho>
        <Button variant="secondary" icon={Minus} disabled={!lista.some(i => i.saldo > 0)} onClick={() => setSaida('escolher')}>Registrar saída</Button>
        <Button icon={Plus} disabled={!lista.length} onClick={() => setEntrada('')}>Registrar entrada</Button>
      </AcoesDoCabecalho>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div className="gc-filtros"><Tabs style={{ marginBottom: 0 }} ativa={aba} onChange={id => setAba(id as Aba)} tabs={[{ id: 'itens', label: 'Itens' }, { id: 'reposicao', label: 'O que comprar' }, { id: 'movimentos', label: 'Movimentos' }, { id: 'inventario', label: 'Inventário' }]} /></div>
        <Button variant="secondary" icon={Plus} onClick={() => setNovoItem(NOVO_ITEM)}>Novo item</Button>
      </div>

      {erro ? <Card><EmptyState icon={Package} titulo="O estoque não carregou" descricao="Confira a conexão com a internet e tente de novo." acao={<Button variant="secondary" onClick={carregar}>Tentar de novo</Button>} /></Card>
        : !itens ? <Card padding={0}><div style={{ paddingTop: 16 }}><Esqueleto /></div></Card>
          : !lista.length && aba !== 'movimentos' ? <Card><EmptyState icon={Package} titulo="Nenhum item no estoque" descricao="Cadastre os insumos e o mínimo de cada um. Ligados aos procedimentos, eles baixam sozinhos quando o atendimento termina." acao={<Button variant="secondary" icon={Plus} onClick={() => setNovoItem(NOVO_ITEM)}>Cadastrar item</Button>} /></Card>
            : aba === 'itens' ? (
              <Card padding={0}>
                <div className="gc-barra">
                  <div className="gc-filtros"><Tabs style={{ marginBottom: 0 }} ativa={filtro} onChange={f => setFiltro(f as typeof filtro)} tabs={[{ id: 'todos', label: `Todos ${lista.length}` }, { id: 'falta', label: `Comprar ${falta.length}` }, { id: 'vence', label: `Perto de vencer ${vence.length}` }]} /></div>
                  <div className="busca"><SearchInput value={busca} onChange={setBusca} placeholder="Buscar item" /></div>
                </div>
                {!visiveis.length ? <EmptyState icon={Package} titulo="Nenhum item aqui" descricao={busca ? `Nada com "${busca}".` : 'Nenhum item nesta situação.'} /> : (
                  <div className="gc-rolagem"><table className="gc-tabela">
                    <thead><tr><th>Item</th><th className="so-grande">Lote</th><th className="so-grande">Validade</th><th>Quantidade</th><th className="so-largo">Usado em 30 dias</th><th className="so-largo">Situação</th><th aria-label="Ações" /></tr></thead>
                    <tbody>{visiveis.map(i => {
                      const alertas = ORDEM.filter(a => i.alertas.includes(a)), baixo = falta.includes(i)
                      const pct = i.estoque_minimo > 0 ? Math.min(100, (i.saldo / (i.estoque_minimo * 2)) * 100) : i.saldo > 0 ? 100 : 0
                      const situacao = alertas.length ? alertas.map(a => <span key={a} style={{ display: 'block' }}><Badge tone={ALERTA[a][1]} dot>{ALERTA[a][0]}</Badge></span>) : <Badge tone="success" dot>Em dia</Badge>
                      const proximo = i.lotes.find(l => l.validade === i.proxima_validade && l.saldo > 0) || i.lotes.find(l => l.saldo > 0)
                      return (
                        <tr key={i.id}>
                          <td className="forte" style={{ whiteSpace: 'normal' }}>{i.nome}<span className="gc-so-celular" style={{ fontWeight: 400 }}>{situacao}</span></td>
                          <td className="so-grande">{proximo?.lote || ''}{i.lotes.filter(l => l.saldo > 0).length > 1 && <span className="sub">mais {i.lotes.filter(l => l.saldo > 0).length - 1}</span>}</td>
                          <td className="so-grande">{i.proxima_validade ? dataBR(i.proxima_validade) : i.saldo > 0 ? 'Sem validade' : ''}</td>
                          <td><span className="est-qtd"><span className="est-barra" aria-hidden><i style={{ width: pct + '%', background: baixo ? 'var(--atencao-ponto)' : 'var(--azul)' }} /></span><span style={{ whiteSpace: 'nowrap' }}><b>{q(i.saldo)}</b> {i.unidade}</span></span><span className="sub">mínimo {q(i.estoque_minimo)}</span></td>
                          <td className="so-largo">{q(i.consumo30)} {i.unidade}</td>
                          <td className="so-largo">{situacao}</td>
                          <td><span className="gc-acoes">
                            {baixo && <button type="button" className="gc-link" onClick={() => setEntrada(i.id)}>Repor</button>}
                            <MenuLinha rotulo={`Mais ações para ${i.nome}`}>
                              {!baixo && <ItemSuspenso icone={Plus} onClick={() => setEntrada(i.id)}>Registrar entrada</ItemSuspenso>}
                              {i.saldo > 0 && <ItemSuspenso icone={Minus} onClick={() => setSaida(i)}>Registrar saída</ItemSuspenso>}
                              <ItemSuspenso icone={Pencil} onClick={() => setNovoItem(i)}>Editar item</ItemSuspenso>
                            </MenuLinha>
                          </span></td>
                        </tr>
                      )
                    })}</tbody>
                  </table></div>
                )}
              </Card>
            ) : aba === 'reposicao' ? <AbaReposicao itens={lista} demo={demo} />
              : aba === 'movimentos' ? <AbaMovimentos demo={demo} />
                : <AbaInventario itens={lista} onAplicar={contagem => post({ acao: 'inventario', contagem }, 'Ajustes lançados')} />}

      {entrada !== null && <EntradaDrawer itens={lista} inicial={entrada} onClose={() => setEntrada(null)} onSalvar={async (corpo) => { if (await post({ acao: 'entrada', ...corpo }, 'Entrada registrada')) setEntrada(null) }} />}
      {novoItem && <ItemModal inicial={novoItem} onClose={() => setNovoItem(null)} onSalvar={async (corpo) => { if (await post({ acao: 'item', ...corpo }, 'Item salvo')) setNovoItem(null) }} />}
      {saida && <SaidaModal itens={lista.filter(i => i.saldo > 0)} inicial={saida === 'escolher' ? null : saida} onClose={() => setSaida(null)} onSalvar={async (item, corpo) => {
        const j = await post({ acao: 'saida', item_id: item.id, ...corpo })
        if (j) { notificar(j.faltou > 0 ? `Saída registrada. Faltaram ${q(j.faltou)} ${item.unidade} no estoque.` : 'Saída registrada'); setSaida(null) }
      }} />}
    </div>
  )
}

const CSS = `
.est-qtd { display: inline-flex; align-items: center; gap: 10px; } .est-qtd b { font-weight: 500; color: var(--texto); }
.est-barra { width: 90px; height: 6px; border-radius: 99px; background: rgba(20,30,50,.07); overflow: hidden; } .est-barra i { display: block; height: 100%; border-radius: 99px; }
.est-linha { display: grid; grid-template-columns: minmax(0,1fr) 84px 34px; gap: 10px; align-items: end; padding-bottom: 14px; border-bottom: 1px solid var(--linha); } .est-linha .lote { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.est-compra { width: 100%; border: 0; background: none; font: inherit; text-align: left; cursor: pointer; display: flex; align-items: center; gap: 12px; padding: 13px 8px; border-radius: 10px; font-size: 13.5px; } .est-compra:hover { background: var(--passar); }
@media (max-width: 760px) { .est-barra { display: none; } }
`

function ItemModal({ inicial, onClose, onSalvar }: { inicial: Partial<Item>; onClose: () => void; onSalvar: (c: any) => void }) {
  const [f, setF] = useState({ nome: inicial.nome || '', unidade: inicial.unidade || 'un', estoque_minimo: String(inicial.estoque_minimo ?? 0), custo_unitario: inicial.custo_unitario != null ? String(inicial.custo_unitario) : '', controla_lote: inicial.controla_lote !== false })
  return (
    <Modal titulo={inicial.id ? 'Editar item' : 'Novo item'} onClose={onClose} largura={460}
      rodape={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button disabled={!f.nome.trim()} onClick={() => onSalvar({ id: inicial.id, ...f, estoque_minimo: Number(f.estoque_minimo) || 0, custo_unitario: f.custo_unitario ? Number(f.custo_unitario) : null })}>Salvar</Button></>}>
      <div style={{ display: 'grid', gap: 14 }}>
        <Field label="Nome"><Input value={f.nome} onChange={e => setF(v => ({ ...v, nome: e.target.value }))} placeholder="Ex.: Seringa 3 ml" aria-label="Nome" autoFocus /></Field>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', gap: 12 }}>
          <Field label="Unidade">
            <Select aria-label="Unidade" value={f.unidade} onChange={e => setF(v => ({ ...v, unidade: e.target.value }))}>
              {['un', 'ml', 'mg', 'frasco', 'ampola', 'seringa', 'caixa', 'pacote', 'par'].map(u => <option key={u} value={u}>{u}</option>)}
            </Select>
          </Field>
          <Field label="Mínimo"><Input type="number" min={0} aria-label="Estoque mínimo" value={f.estoque_minimo} onChange={e => setF(v => ({ ...v, estoque_minimo: e.target.value }))} /></Field>
          <Field label="Custo em reais"><Input type="number" min={0} step="0.01" aria-label="Custo em reais" value={f.custo_unitario} onChange={e => setF(v => ({ ...v, custo_unitario: e.target.value }))} placeholder="Opcional" /></Field>
        </div>
        <p className="gc-apoio">Abaixo do mínimo, o item entra em Comprar.</p>
      </div>
    </Modal>
  )
}

function SaidaModal({ itens, inicial, onClose, onSalvar }: { itens: Item[]; inicial: Item | null; onClose: () => void; onSalvar: (item: Item, c: any) => void }) {
  const [id, setId] = useState(inicial?.id || '')
  const [qtd, setQtd] = useState('1')
  const [tipo, setTipo] = useState<'saida_avulsa' | 'perda' | 'vencido'>('saida_avulsa')
  const [motivo, setMotivo] = useState('')
  const item = itens.find(i => i.id === id) || null
  return (
    <Modal titulo="Registrar saída" onClose={onClose} largura={440}
      rodape={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button disabled={!item || !(Number(qtd) > 0)} onClick={() => item && onSalvar(item, { quantidade: Number(qtd), tipo, motivo })}>Registrar saída</Button></>}>
      <div style={{ display: 'grid', gap: 14 }}>
        <Field label="Item"><Select aria-label="Item" value={id} onChange={e => setId(e.target.value)}><option value="">Escolher item</option>{itens.map(i => <option key={i.id} value={i.id}>{i.nome} ({q(i.saldo)} {i.unidade})</option>)}</Select></Field>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} role="group" aria-label="Tipo de saída">
          {([['saida_avulsa', 'Uso avulso'], ['perda', 'Perda'], ['vencido', 'Vencido']] as const).map(([v, l]) => <Chip key={v} ativo={tipo === v} onClick={() => setTipo(v)}>{l}</Chip>)}
        </div>
        <Field label="Quantidade" hint={item ? `Há ${q(item.saldo)} ${item.unidade}. Sai primeiro do lote que vence antes.` : 'Sai primeiro do lote que vence antes.'}><Input type="number" min={0} step="0.01" value={qtd} onChange={e => setQtd(e.target.value)} aria-label="Quantidade" /></Field>
        <Field label="Motivo (opcional)"><Input value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Ex.: frasco quebrou" aria-label="Motivo" /></Field>
      </div>
    </Modal>
  )
}

function EntradaDrawer({ itens, inicial, onClose, onSalvar }: { itens: Item[]; inicial: string; onClose: () => void; onSalvar: (c: any) => void }) {
  const vazia = { item_id: '', quantidade: '', lote: '', validade: '' }
  const [fornecedor, setFornecedor] = useState('')
  const [linhas, setLinhas] = useState([{ ...vazia, item_id: inicial }])
  const set = (k: number, c: string, v: string) => setLinhas(l => l.map((x, j) => j === k ? { ...x, [c]: v } : x))
  const prontas = linhas.filter(l => l.item_id && Number(l.quantidade) > 0)
  const salvar = async () => {
    if (prontas.some(l => l.validade && l.validade < hoje()) && !(await confirmar({ titulo: 'Há lote já vencido', mensagem: 'Uma das validades está no passado. Dar entrada mesmo assim?', confirmar: 'Dar entrada' }))) return
    onSalvar({ fornecedor, linhas: prontas.map(l => ({ ...l, quantidade: Number(l.quantidade) })) })
  }
  return (
    <Drawer titulo="Registrar entrada" onClose={onClose} largura={480} rodape={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button disabled={!prontas.length} onClick={salvar}>Dar entrada{prontas.length > 1 ? ` em ${prontas.length} itens` : ''}</Button></>}>
      <div style={{ display: 'grid', gap: 16 }}>
        <Field label="Fornecedor (opcional)"><Input value={fornecedor} onChange={e => setFornecedor(e.target.value)} placeholder="Ex.: Distribuidora Saúde" aria-label="Fornecedor" /></Field>
        {linhas.map((l, k) => (
          <div key={k} className="est-linha">
            <Field label="Item">
              <Select aria-label={`Item ${k + 1}`} value={l.item_id} onChange={e => set(k, 'item_id', e.target.value)}>
                <option value="">Escolher item</option>
                {itens.map(i => <option key={i.id} value={i.id}>{i.nome} ({i.unidade})</option>)}
              </Select>
            </Field>
            <Field label="Quantidade"><Input type="number" min={0} step="0.01" aria-label={`Quantidade do item ${k + 1}`} value={l.quantidade} onChange={e => set(k, 'quantidade', e.target.value)} /></Field>
            {linhas.length > 1 ? <IconButton icon={Trash2} aria-label={`Tirar item ${k + 1}`} title="Tirar item" style={{ marginBottom: 3 }} onClick={() => setLinhas(x => x.filter((_, j) => j !== k))} /> : <span />}
            <div className="lote">
              <Field label="Lote (opcional)"><Input aria-label={`Lote do item ${k + 1}`} value={l.lote} onChange={e => set(k, 'lote', e.target.value)} /></Field>
              <Field label="Validade (opcional)"><Input type="date" aria-label={`Validade do item ${k + 1}`} value={l.validade} onChange={e => set(k, 'validade', e.target.value)} /></Field>
            </div>
          </div>
        ))}
        <Button variant="secondary" icon={Plus} onClick={() => setLinhas(l => [...l, vazia])} style={{ justifySelf: 'start' }}>Mais um item</Button>
      </div>
    </Drawer>
  )
}

function AbaReposicao({ itens, demo }: { itens: Item[]; demo: boolean }) {
  const [lista, setLista] = useState<Repo[] | null>(null)
  const [aberto, setAberto] = useState<string | null>(null)
  useEffect(() => {
    if (demo) {
      setLista(itens.map(i => ({ item_id: i.id, nome: i.nome, unidade: i.unidade, saldo: i.saldo, ...sugestaoReposicao({ saldo: i.saldo, minimo: i.estoque_minimo, consumo30: i.consumo30, previsto14: 0, vencendo: i.lotes.filter(l => l.validade && l.validade <= new Date(Date.now() + 30 * 864e5).toLocaleDateString('en-CA')).reduce((s, l) => s + l.saldo, 0) }) })).filter(r => r.sugerido > 0))
      return
    }
    fetch('/api/estoque?ver=reposicao').then(r => r.json()).then(j => setLista(j.reposicao || [])).catch(() => setLista([]))
  }, [demo, itens])
  const texto = useMemo(() => (lista || []).map(r => `${r.nome}: ${q(r.sugerido)} ${r.unidade}`).join('\n'), [lista])
  if (!lista) return <Card padding={0}><div style={{ paddingTop: 16 }}><Esqueleto linhas={4} /></div></Card>
  if (!lista.length) return <Card><EmptyState icon={ClipboardCheck} titulo="Nada para comprar agora" descricao="O estoque cobre o uso dos próximos 30 dias e a agenda dos próximos 14." /></Card>
  const copiar = () => copiarTexto('Pedido de compra\n' + texto, 'Lista copiada. Cole na conversa com o fornecedor', 'O navegador não deixou copiar. Baixe a planilha.')
  return (
    <Card padding={0}>
      <div className="gc-barra">
        <p className="gc-apoio" style={{ flex: '1 1 260px' }}>Para cobrir 30 dias de uso e a agenda dos próximos 14. Abra um item para ver a conta.</p>
        <Button size="sm" variant="secondary" icon={Copy} onClick={copiar}>Copiar lista</Button>
        <Button size="sm" variant="secondary" icon={Download} onClick={() => {
          const csv = 'Item;Quantidade;Unidade\n' + (lista || []).map(r => `${r.nome};${String(r.sugerido).replace('.', ',')};${r.unidade}`).join('\n')
          const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })); a.download = 'reposicao.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
        }}>Baixar planilha</Button>
      </div>
      <ul style={{ listStyle: 'none', margin: 0, padding: '0 12px 12px' }}>{lista.map(r => (
        <li key={r.item_id} style={{ borderTop: '1px solid var(--linha)' }}>
          <button type="button" className="est-compra" aria-expanded={aberto === r.item_id} onClick={() => setAberto(aberto === r.item_id ? null : r.item_id)}>
            <span style={{ flex: 1, minWidth: 0 }}><b style={{ fontWeight: 500 }}>{r.nome}</b><span style={{ display: 'block', fontSize: 13, color: 'var(--texto-2)' }}>Há {q(r.saldo)} {r.unidade}</span></span>
            <b style={{ fontWeight: 600 }}>Comprar {q(r.sugerido)} {r.unidade}</b>
            <Icon icon={ChevronDown} size={16} color="var(--icone)" style={{ transform: aberto === r.item_id ? 'rotate(180deg)' : 'none' }} />
          </button>
          {aberto === r.item_id && <ul style={{ margin: '0 0 12px', padding: '0 8px 0 26px', fontSize: 13.5, color: 'var(--texto-2)', lineHeight: 1.6 }}>{r.porque.map(p => <li key={p}>{p}</li>)}</ul>}
        </li>
      ))}</ul>
    </Card>
  )
}

function AbaMovimentos({ demo }: { demo: boolean }) {
  const [movs, setMovs] = useState<Mov[] | null>(null)
  useEffect(() => {
    if (demo) {
      const agora = Date.now()
      setMovs([
        { id: 'm1', tipo: 'baixa_procedimento', quantidade: -1, falta: 0, fornecedor: null, motivo: null, criado_em: new Date(agora - 3600e3).toISOString(), item: { nome: 'Ácido hialurônico 1 ml', unidade: 'seringa' }, lote: { lote: 'AH2291', validade: null }, paciente: { nome: 'Mariana Costa Ribeiro' } },
        { id: 'm2', tipo: 'entrada', quantidade: 200, falta: 0, fornecedor: 'Distribuidora Saúde', motivo: null, criado_em: new Date(agora - 86400e3).toISOString(), item: { nome: 'Seringa 3 ml', unidade: 'un' }, lote: { lote: 'S-01', validade: null }, paciente: null },
        { id: 'm3', tipo: 'perda', quantidade: -1, falta: 0, fornecedor: null, motivo: 'Frasco quebrou', criado_em: new Date(agora - 2 * 86400e3).toISOString(), item: { nome: 'Lidocaína 2%', unidade: 'frasco' }, lote: { lote: 'LD19', validade: null }, paciente: null },
      ])
      return
    }
    fetch('/api/estoque?ver=movimentos').then(r => r.json()).then(j => setMovs(j.movimentos || [])).catch(() => setMovs([]))
  }, [demo])
  if (!movs) return <Card padding={0}><div style={{ paddingTop: 16 }}><Esqueleto linhas={4} /></div></Card>
  if (!movs.length) return <Card><EmptyState icon={Package} titulo="Nenhum movimento ainda" descricao="Entradas, baixas dos procedimentos, perdas e ajustes ficam aqui. Nada é apagado." /></Card>
  return (
    <Card padding={0}><div className="gc-rolagem" style={{ paddingTop: 12 }}><table className="gc-tabela">
      <thead><tr><th>Quando</th><th>Item</th><th className="so-largo">Movimento</th><th className="so-grande">Lote</th><th className="so-grande">Detalhe</th><th className="num">Quantidade</th></tr></thead>
      <tbody>{movs.map(m => {
        const detalhe = [m.paciente?.nome, m.fornecedor, m.motivo].filter(Boolean).join(', ')
        return (
          <tr key={m.id}>
            <td>{new Date(m.criado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
            <td className="forte" style={{ whiteSpace: 'normal' }}>{m.item?.nome}<span className="sub gc-so-celular">{[NOME_TIPO[m.tipo] || m.tipo, detalhe].filter(Boolean).join(', ')}</span></td>
            <td className="so-largo">{NOME_TIPO[m.tipo] || m.tipo}</td><td className="so-grande">{m.lote?.lote || ''}</td><td className="so-grande corta">{detalhe}</td>
            <td className="num forte" style={{ color: m.quantidade > 0 ? 'var(--ok)' : m.falta > 0 ? 'var(--erro)' : undefined }}>{m.falta > 0 ? `Faltaram ${q(m.falta)}` : `${m.quantidade > 0 ? '+' : ''}${q(m.quantidade)}`} {m.item?.unidade}</td>
          </tr>
        )
      })}</tbody>
    </table></div></Card>
  )
}

function AbaInventario({ itens, onAplicar }: { itens: Item[]; onAplicar: (contagem: { item_id: string; contado: number }[]) => void }) {
  const [contado, setContado] = useState<Record<string, string>>({})
  const difs = itens.filter(i => contado[i.id] !== undefined && contado[i.id] !== '' && Number(contado[i.id]) !== i.saldo)
  return (
    <Card padding={0}>
      <div className="gc-barra">
        <p className="gc-apoio" style={{ flex: '1 1 260px' }}>Conte o que há na prateleira e digite. Só os itens contados geram ajuste.</p>
        <Button variant="secondary" disabled={!difs.length} onClick={() => onAplicar(difs.map(i => ({ item_id: i.id, contado: Number(contado[i.id]) })))}>{difs.length ? `Lançar ${difs.length} ${difs.length === 1 ? 'ajuste' : 'ajustes'}` : 'Lançar ajustes'}</Button>
      </div>
      <div className="gc-rolagem"><table className="gc-tabela">
        <thead><tr><th>Item</th><th className="num">No sistema</th><th style={{ width: 130 }}>Contado</th><th className="num" style={{ width: 96 }}>Diferença</th></tr></thead>
        <tbody>{itens.map(i => {
          const c = contado[i.id], dif = c !== undefined && c !== '' ? Number(c) - i.saldo : null
          return (
            <tr key={i.id}>
              <td className="forte" style={{ whiteSpace: 'normal' }}>{i.nome}</td><td className="num">{q(i.saldo)} {i.unidade}</td>
              <td style={{ padding: '6px 8px' }}><Input type="number" min={0} step="0.01" value={c ?? ''} onChange={e => setContado(v => ({ ...v, [i.id]: e.target.value }))} aria-label={`Quantidade contada de ${i.nome}`} /></td>
              <td className="num" style={{ color: !dif ? undefined : dif > 0 ? 'var(--ok)' : 'var(--erro)' }}>{dif === null ? '' : dif === 0 ? 'Confere' : `${dif > 0 ? '+' : ''}${q(dif)}`}</td>
            </tr>
          )
        })}</tbody>
      </table></div>
    </Card>
  )
}
