'use client'

import { useEffect, useRef, useState } from 'react'
import { Badge, Button, Field, Input, Modal, SearchInput, SegmentedControl, Select } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { usePageHeader } from '@/components/shell/header-context'
import { Bloco, EsqueletoConfig, PaginaConfig, Painel } from '@/components/configuracoes/base'

type Aba = 'stats' | 'pedidos' | 'clinicas' | 'medicos'
type Pedido = { id: string; titulo: string; mensagem: string; lida: boolean | null; criado_em: string }
type Clinica = { id: string; nome: string | null; plano: string | null; criado_em: string; ativo: boolean; email_admin: string | null; medicos: number | null }
type Medico = { id: string; nome: string | null; email: string | null; crm: string | null; especialidade: string | null; cargo: string | null; ativo: boolean; criado_em: string }

// '' = sem plano (contas antigas: sem limite de créditos)
const PLANOS = [['', 'Sem plano'], ['gratis', 'Grátis'], ['solo', 'Solo'], ['clinica', 'Clínica'], ['pro', 'Pro']]

/** O código de acesso é o que a pessoa digitou: ele não fica escrito na página. */
async function chamar(token: string, action: string, extra?: Record<string, unknown>) {
  try {
    const r = await fetch('/api/superadmin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, action, ...extra }),
    })
    const d = await r.json().catch(() => ({}))
    return r.ok && !d.error ? { ok: true as const, d } : { ok: false as const, negado: r.status === 401, erro: String(d.error || '') }
  } catch {
    return { ok: false as const, negado: false, erro: '' }
  }
}

const fmt = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
const nomePlano = (p: string | null) => PLANOS.find(x => x[0] === (p || ''))?.[1] || p || 'Sem plano'

export default function SuperAdmin() {
  usePageHeader('Administração geral')
  const [token, setToken] = useState('')
  const [dentro, setDentro] = useState(false)
  const [entrando, setEntrando] = useState(false)
  const [erroEntrada, setErroEntrada] = useState('')
  const [aba, setAba] = useState<Aba>('stats')
  const [stats, setStats] = useState<any>(null)
  const [clinicas, setClinicas] = useState<Clinica[]>([])
  const [medicos, setMedicos] = useState<Medico[]>([])
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [carregando, setCarregando] = useState(false)
  const [falhou, setFalhou] = useState(false)
  const [busca, setBusca] = useState('')
  const [creditosPara, setCreditosPara] = useState<Clinica | null>(null)
  const [creditos, setCreditos] = useState('100')

  async function entrar(e: React.FormEvent) {
    e.preventDefault()
    if (!token || entrando) return
    setEntrando(true); setErroEntrada('')
    const r = await chamar(token, 'stats')
    setEntrando(false)
    if (r.ok) { setStats(r.d); setDentro(true) }
    else setErroEntrada(r.negado ? 'Código incorreto. Confira e tente de novo.' : r.erro || 'Não foi possível entrar. Verifique a conexão e tente de novo.')
  }

  const pedida = useRef<Aba>('stats')   // resposta de uma aba que já ficou para trás não mexe no aviso da atual
  async function carregar(qual: Aba) {
    pedida.current = qual
    setCarregando(true); setFalhou(false)
    const r = await chamar(token, qual === 'stats' ? 'stats' : qual === 'pedidos' ? 'list_pedidos' : qual === 'clinicas' ? 'list_clinicas' : 'list_medicos')
    if (pedida.current === qual) { setCarregando(false); setFalhou(!r.ok) }
    if (!r.ok) return
    if (qual === 'stats') setStats(r.d)
    if (qual === 'pedidos') setPedidos(r.d.pedidos || [])
    if (qual === 'clinicas') setClinicas(r.d.clinicas || [])
    if (qual === 'medicos') setMedicos(r.d.medicos || [])
  }

  useEffect(() => {
    if (!dentro) return
    setBusca('')
    carregar(aba)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aba, dentro])

  const avisarErro = (texto: string, erro: string) => notificar(erro ? `${texto} Motivo: ${erro}` : `${texto} Tente de novo.`, 'erro')

  async function excluirMedico(m: Medico) {
    if (!await confirmar({ titulo: `Excluir ${m.nome || 'este cadastro'}?`, mensagem: 'As consultas, os pacientes e os agendamentos deste cadastro também serão apagados. Não dá para desfazer.', confirmar: 'Excluir', perigo: true })) return
    const r = await chamar(token, 'delete_medico', { medico_id: m.id })
    if (!r.ok) return avisarErro('O cadastro não foi excluído.', r.erro)
    setMedicos(l => l.filter(x => x.id !== m.id))
    notificar('Cadastro excluído')
  }

  async function excluirClinica(c: Clinica) {
    if (!await confirmar({ titulo: `Excluir ${c.nome || 'esta clínica'}?`, mensagem: 'Todos os médicos da clínica, com suas consultas, pacientes e agendamentos, também serão apagados. Não dá para desfazer.', confirmar: 'Excluir', perigo: true })) return
    const r = await chamar(token, 'delete_clinica', { clinica_id: c.id })
    if (!r.ok) return avisarErro('A clínica não foi excluída.', r.erro)
    setClinicas(l => l.filter(x => x.id !== c.id))
    notificar('Clínica excluída')
  }

  async function marcarVisto(p: Pedido) {
    const r = await chamar(token, 'pedido_visto', { pedido_id: p.id })
    if (!r.ok) return avisarErro('O pedido não foi marcado.', r.erro)
    setPedidos(l => l.map(x => x.id === p.id ? { ...x, lida: true } : x))
  }

  async function alterarPlano(c: Clinica, plano: string) {
    const r = await chamar(token, 'change_plano', { clinica_id: c.id, plano })
    if (!r.ok) return avisarErro('O plano não foi alterado.', r.erro)
    setClinicas(l => l.map(x => x.id === c.id ? { ...x, plano } : x))
    notificar('Plano atualizado')
  }

  const adicionando = useRef(false)
  async function adicionarCreditos(e: React.FormEvent) {
    e.preventDefault()
    const n = Number(creditos)
    if (!creditosPara || !(n > 0) || adicionando.current) return
    adicionando.current = true
    const r = await chamar(token, 'add_creditos', { clinica_id: creditosPara.id, creditos: n })
    adicionando.current = false
    if (!r.ok) return avisarErro('Os créditos não foram adicionados.', r.erro)
    setCreditosPara(null)
    notificar(`${n} créditos adicionados`)
  }

  function sair() { setDentro(false); setToken(''); setStats(null); setClinicas([]); setMedicos([]); setAba('stats') }

  if (!dentro) return (
    <div style={{ minHeight: '100%', display: 'grid', placeItems: 'center', padding: 16, boxSizing: 'border-box' }}>
      <form onSubmit={entrar} style={{ width: '100%', maxWidth: 380, boxSizing: 'border-box', padding: 32, borderRadius: 16, border: '1px solid var(--linha)', background: '#fff', display: 'grid', gap: 20 }}>
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--texto-2)' }}>Acesso só da equipe do Clinical 360.</p>
        <Field label="Código de acesso">
          <Input type="password" autoComplete="off" aria-label="Código de acesso" value={token} onChange={e => { setToken(e.target.value); setErroEntrada('') }} />
        </Field>
        {erroEntrada && <p role="alert" style={{ margin: '-8px 0 0', fontSize: 13, color: 'var(--erro)' }}>{erroEntrada}</p>}
        <Button type="submit" block disabled={!token || entrando}>{entrando ? 'Entrando' : 'Entrar'}</Button>
      </form>
    </div>
  )

  const q = busca.trim().toLowerCase()
  const acha = (...v: (string | null)[]) => !q || v.some(x => x?.toLowerCase().includes(q))
  const clinicasVistas = clinicas.filter(c => acha(c.nome, c.email_admin))
  const medicosVistos = medicos.filter(m => acha(m.nome, m.email))
  const planos = Object.entries((stats?.planoMap || {}) as Record<string, number>)

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px 16px', flexWrap: 'wrap', padding: '16px 24px 0 16px' }}>
        <SegmentedControl<Aba> value={aba} onChange={setAba} options={[{ value: 'stats', label: 'Resumo' }, { value: 'pedidos', label: 'Pedidos' }, { value: 'clinicas', label: 'Clínicas' }, { value: 'medicos', label: 'Médicos' }]} />
        <Button variant="secondary" onClick={sair} style={{ marginLeft: 'auto' }}>Sair</Button>
      </div>

        <PaginaConfig>
          {falhou ? (
            <Painel largo titulo="Não foi possível carregar" descricao="Verifique a conexão e tente de novo." acao={<Button variant="secondary" onClick={() => carregar(aba)}>Tentar de novo</Button>} />
          ) : aba === 'stats' ? (
            <Painel largo titulo="Resumo" descricao={stats ? `${stats.totalClinicas || 0} clínicas, ${stats.totalMedicos || 0} médicos, ${stats.totalPacientes || 0} pacientes e ${stats.totalConsultas || 0} consultas no total.` : undefined}>
              {!stats ? <EsqueletoConfig /> : <>
                {planos.length > 0 && (
                  <Bloco titulo="Clínicas por plano">
                    <div className="cfg-lista">{planos.map(([p, n]) => <div key={p} className="cfg-linha"><span className="corpo">{nomePlano(p)}</span>{n}</div>)}</div>
                  </Bloco>
                )}
                <Bloco titulo="Últimos cadastros">
                  <table className="cfg-tab">
                    <thead><tr><th>Nome</th><th className="so-largo">Função</th><th className="fim">Cadastro</th></tr></thead>
                    <tbody>
                      {(stats.ultimosCadastros || []).map((m: Medico) => (
                        <tr key={m.id}><td><span className="nome">{m.nome}</span><small>{m.email}</small></td><td className="so-largo">{m.cargo === 'admin' ? 'Administração' : 'Médico'}</td><td className="fim">{fmt(m.criado_em)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </Bloco>
              </>}
            </Painel>
          ) : aba === 'pedidos' ? (
            <Painel largo titulo="Pedidos" descricao={carregando ? undefined : `${pedidos.filter(p => !p.lida).length} para responder`}>
              {carregando ? <EsqueletoConfig /> : pedidos.length === 0 ? <p className="cfg-apoio">Nenhum pedido de plano ou de migração até agora.</p> : (
                <div className="cfg-lista">
                  {pedidos.map(p => (
                    <div key={p.id} className="cfg-linha" style={{ flexWrap: 'wrap' }}>
                      <div className="corpo" style={{ flex: '1 1 240px' }}><span className="nome">{p.titulo}</span><small>{p.mensagem}</small><small>{fmt(p.criado_em)}</small></div>
                      {p.lida ? <Badge>Respondido</Badge> : <Button variant="secondary" onClick={() => marcarVisto(p)}>Marcar como respondido</Button>}
                    </div>
                  ))}
                </div>
              )}
            </Painel>
          ) : aba === 'clinicas' ? (
            <Painel largo titulo="Clínicas" descricao={carregando ? undefined : `${clinicas.length} cadastradas`} acao={<SearchInput value={busca} onChange={setBusca} placeholder="Buscar por nome ou e-mail" style={{ width: 260 }} />}>
              {carregando ? <EsqueletoConfig /> : clinicasVistas.length === 0 ? <p className="cfg-apoio">Nenhuma clínica encontrada.</p> : (
                <div className="cfg-lista">
                  {clinicasVistas.map(c => (
                    <div key={c.id} className="cfg-linha" style={{ flexWrap: 'wrap' }}>
                      <div className="corpo" style={{ flex: '1 1 240px' }}>
                        <span className="nome">{c.nome || 'Sem nome'}</span>
                        <small>{c.email_admin}</small>
                        <small>{c.medicos || 0} médicos, desde {fmt(c.criado_em)}</small>
                      </div>
                      {!c.ativo && <Badge tone="danger" dot>Inativa</Badge>}
                      <div className="cfg-acoes">
                        <Select aria-label={`Plano de ${c.nome || 'clínica sem nome'}`} value={c.plano || ''} onChange={e => alterarPlano(c, e.target.value)} style={{ width: 130 }}>
                          {PLANOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        </Select>
                        <Button variant="secondary" onClick={() => { setCreditos('100'); setCreditosPara(c) }}>Adicionar créditos</Button>
                        <Button variant="ghost" onClick={() => excluirClinica(c)}>Excluir</Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Painel>
          ) : (
            <Painel largo titulo="Médicos" descricao={carregando ? undefined : `${medicos.length} cadastrados`} acao={<SearchInput value={busca} onChange={setBusca} placeholder="Buscar por nome ou e-mail" style={{ width: 260 }} />}>
              {carregando ? <EsqueletoConfig /> : medicosVistos.length === 0 ? <p className="cfg-apoio">Nenhum cadastro encontrado.</p> : (
                <div className="cfg-lista">
                  {medicosVistos.map(m => (
                    <div key={m.id} className="cfg-linha" style={{ flexWrap: 'wrap' }}>
                      <div className="corpo" style={{ flex: '1 1 240px' }}>
                        <span className="nome">{m.nome || 'Sem nome'}</span>
                        <small>{m.email}</small>
                        <small>{[m.especialidade || 'Sem especialidade', m.crm, m.cargo === 'admin' && 'Administração', `desde ${fmt(m.criado_em)}`].filter(Boolean).join(', ')}</small>
                      </div>
                      {!m.ativo && <Badge tone="danger" dot>Inativo</Badge>}
                      <Button variant="ghost" onClick={() => excluirMedico(m)}>Excluir</Button>
                    </div>
                  ))}
                </div>
              )}
            </Painel>
          )}
        </PaginaConfig>

      {creditosPara && (
        <Modal titulo="Adicionar créditos de IA" largura={400} onClose={() => setCreditosPara(null)}>
          <form onSubmit={adicionarCreditos} style={{ display: 'grid', gap: 18 }}>
            <Field label={`Créditos para ${creditosPara.nome || 'a clínica'}`} hint="Valem por 60 dias.">
              <Input type="number" min={1} max={100000} autoFocus aria-label="Quantidade de créditos" value={creditos} onChange={e => setCreditos(e.target.value)} />
            </Field>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button variant="secondary" onClick={() => setCreditosPara(null)}>Cancelar</Button>
              <Button type="submit" disabled={!(Number(creditos) > 0)}>Adicionar</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
