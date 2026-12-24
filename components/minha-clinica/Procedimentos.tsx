'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Stethoscope, Pencil } from '@/components/icones'
import { Badge, Button, EmptyState, Field, IconButton, Input, Modal, ModalAcoes, Select } from '@/components/ui'
import { EsqueletoConfig, Painel } from '@/components/configuracoes/base'
import { TIPOS_SALA } from '@/components/minha-clinica/SalasEquipamentos'
import { InsumosDoProcedimento } from '@/components/minha-clinica/InsumosDoProcedimento'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { avisoDemo, ehDemo } from '@/lib/demo'
import { PROCEDIMENTOS_DEMO } from './demo'

export function Procedimentos() {
  const router = useRouter()
  const [clinicaId, setClinicaId] = useState<string>('')
  const [procedimentos, setProcedimentos] = useState<any[]>([])
  const [carregando, setCarregando] = useState(true)
  const [modalAberto, setModalAberto] = useState(false)
  const [editando, setEditando] = useState<any>(null)
  const [form, setForm] = useState({ nome: '', duracao: '30', valor: '', custo_insumos: '', custo_operacional: '', tipo_sala: '', equipamentos_tipos: '' })
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (ehDemo()) { setClinicaId('demo'); setProcedimentos(PROCEDIMENTOS_DEMO); setCarregando(false); return }
    const ca = localStorage.getItem('clinica_admin')
    if (!ca) {
      // Só admin da clínica acessa
      notificar('Acesso restrito a administradores da clínica', 'erro')
      router.push('/dashboard')
      return
    }
    const admin = JSON.parse(ca)
    if (!admin.clinica_id) {
      router.push('/dashboard')
      return
    }
    setClinicaId(admin.clinica_id)
    carregar(admin.clinica_id)
  }, [router])

  const carregar = async (cid: string) => {
    setCarregando(true)
    const r = await fetch('/api/procedimentos?clinica_id=' + cid + '&incluir_inativos=1')
    const d = await r.json()
    setProcedimentos(d.procedimentos || [])
    setCarregando(false)
  }

  const toast = (tipo: 'ok' | 'erro', texto: string) => notificar(texto, tipo)

  const abrirNovo = () => {
    setEditando(null)
    setForm({ nome: '', duracao: '30', valor: '', custo_insumos: '', custo_operacional: '', tipo_sala: '', equipamentos_tipos: '' })
    setModalAberto(true)
  }

  const abrirEditar = (p: any) => {
    setEditando(p)
    setForm({
      nome: p.nome,
      duracao: String(p.duracao),
      valor: p.valor != null ? String(p.valor) : '',
      custo_insumos: p.custo_insumos != null ? String(p.custo_insumos) : '',
      custo_operacional: p.custo_operacional != null ? String(p.custo_operacional) : '',
      tipo_sala: p.tipo_sala || '',
      equipamentos_tipos: (p.equipamentos_tipos || []).join(', '),
    })
    setModalAberto(true)
  }

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.nome.trim()) return toast('erro', 'Dê um nome ao procedimento.')
    if (ehDemo()) {
      // Demonstração: só muda a lista na tela
      const dados = { nome: form.nome.trim(), duracao: Number(form.duracao) || 30, valor: form.valor ? Number(form.valor) : null, custo_insumos: form.custo_insumos ? Number(form.custo_insumos) : null, custo_operacional: form.custo_operacional ? Number(form.custo_operacional) : null }
      setProcedimentos(l => editando ? l.map(x => x.id === editando.id ? { ...x, ...dados } : x) : [...l, { id: 'demo-proc-' + Date.now(), ativo: true, ...dados }])
      setModalAberto(false); avisoDemo(); return
    }
    setSalvando(true)
    try {
      if (editando) {
        const r = await fetch('/api/procedimentos', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editando.id, ...form }),
        })
        const d = await r.json()
        if (d.error) throw new Error(d.error)
        toast('ok', 'Procedimento atualizado')
      } else {
        const r = await fetch('/api/procedimentos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clinica_id: clinicaId, ...form }),
        })
        const d = await r.json()
        if (d.error) throw new Error(d.error)
        toast('ok', 'Procedimento criado')
      }
      setModalAberto(false)
      carregar(clinicaId)
    } catch (err: any) {
      toast('erro', err.message)
    }
    setSalvando(false)
  }

  const toggleAtivo = async (p: any) => {
    if (ehDemo()) { setProcedimentos(l => l.map(x => x.id === p.id ? { ...x, ativo: !x.ativo } : x)); avisoDemo(); return }
    await fetch('/api/procedimentos', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: p.id, ativo: !p.ativo }),
    })
    carregar(clinicaId)
  }

  const excluir = async (p: any) => {
    if (!(await confirmar({ titulo: `Desativar “${p.nome}”?`, mensagem: 'Ele deixa de aparecer na agenda e nas comandas. Você pode reativar depois.', confirmar: 'Desativar' }))) return
    if (ehDemo()) { setProcedimentos(l => l.map(x => x.id === p.id ? { ...x, ativo: false } : x)); avisoDemo(); return }
    await fetch('/api/procedimentos?id=' + p.id, { method: 'DELETE' })
    carregar(clinicaId)
    toast('ok', 'Procedimento desativado')
  }

  const fmtValor = (v: number | null) => v == null ? 'Sem valor' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

  const ativos = procedimentos.filter(p => p.ativo)
  const inativos = procedimentos.filter(p => !p.ativo)

  const linha = (p: any) => {
    const custo = Number(p.custo_insumos || 0) + Number(p.custo_operacional || 0)
    const margem = p.valor > 0 && custo ? Math.round(((p.valor - custo) / p.valor) * 100) : null
    return (
      <tr key={p.id}>
        <td><span className="nome" style={p.ativo ? undefined : { color: 'var(--texto-3)' }}>{p.nome}</span></td>
        <td className="so-largo">{p.duracao} min</td>
        <td className="num" style={{ color: 'var(--texto)', whiteSpace: 'nowrap' }}>{fmtValor(p.valor)}</td>
        <td className="num so-largo">{margem === null ? '' : `${margem}%`}</td>
        <td className="so-largo" style={{ paddingLeft: 24 }}>{p.ativo ? <Badge tone="success" dot>Ativo</Badge> : <Badge dot>Inativo</Badge>}</td>
        <td className="fim">
          <button type="button" className="cfg-link" style={{ marginRight: 10 }} aria-label={`${p.ativo ? 'Desativar' : 'Reativar'} ${p.nome}`} onClick={() => p.ativo ? excluir(p) : toggleAtivo(p)}>{p.ativo ? 'Desativar' : 'Reativar'}</button>
          <IconButton icon={Pencil} size={32} title="Editar" aria-label={`Editar ${p.nome}`} onClick={() => abrirEditar(p)} style={{ verticalAlign: 'middle' }} />
        </td>
      </tr>
    )
  }

  return (
    <>
      <Painel largo titulo="Procedimentos" descricao="Consultas, exames e procedimentos que a clínica oferece. Aparecem na agenda e nas comandas."
        acao={!carregando && <Button icon={Plus} onClick={abrirNovo}>Novo procedimento</Button>}>
        {carregando ? <EsqueletoConfig /> : !procedimentos.length ? (
          <EmptyState icon={Stethoscope} titulo="Nenhum procedimento cadastrado" descricao="Cadastre consultas, exames e procedimentos com valor e duração. Eles aparecem na agenda e nas comandas." />
        ) : (
          <table className="cfg-tab">
            <thead><tr><th>Procedimento</th><th className="so-largo">Duração</th><th className="num">Valor</th><th className="num so-largo">Margem</th><th className="so-largo" style={{ paddingLeft: 24 }}>Situação</th><th><span className="sr-only">Ações</span></th></tr></thead>
            <tbody>{[...ativos, ...inativos].map(linha)}</tbody>
          </table>
        )}
      </Painel>

      {/* Modal criar/editar */}
      {modalAberto && (
        <Modal titulo={editando ? 'Editar procedimento' : 'Novo procedimento'} onClose={() => setModalAberto(false)} largura={480}>
          <form onSubmit={salvar} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Field label="Nome">
              <Input value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))}
                placeholder="Ex.: Consulta clínica geral, ECG, Holter 24h" autoFocus />
            </Field>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Field label="Duração padrão">
                <Select aria-label="Duração padrão" value={form.duracao} onChange={e => setForm(f => ({ ...f, duracao: e.target.value }))}>
                  <option value="15">15 min</option>
                  <option value="30">30 min</option>
                  <option value="45">45 min</option>
                  <option value="60">1 hora</option>
                  <option value="90">1h30</option>
                  <option value="120">2 horas</option>
                </Select>
              </Field>
              <Field label="Valor (R$)">
                <Input type="number" step="0.01" value={form.valor}
                  onChange={e => setForm(f => ({ ...f, valor: e.target.value }))}
                  placeholder="Opcional" />
              </Field>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Field label="Custo de insumos (R$)">
                <Input type="number" step="0.01" value={form.custo_insumos}
                  onChange={e => setForm(f => ({ ...f, custo_insumos: e.target.value }))}
                  placeholder="0,00" />
              </Field>
              <Field label="Custo operacional (R$)">
                <Input type="number" step="0.01" value={form.custo_operacional}
                  onChange={e => setForm(f => ({ ...f, custo_operacional: e.target.value }))}
                  placeholder="0,00" />
              </Field>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Field label="Precisa de sala" hint="A agenda reserva uma sala livre desse tipo">
                <Select value={form.tipo_sala} onChange={e => setForm(f => ({ ...f, tipo_sala: e.target.value }))}>
                  <option value="">Qualquer sala</option>
                  {TIPOS_SALA.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </Select>
              </Field>
              <Field label="Precisa de equipamentos" hint="Tipos separados por vírgula (ex.: laser)">
                <Input value={form.equipamentos_tipos} onChange={e => setForm(f => ({ ...f, equipamentos_tipos: e.target.value }))} placeholder="Nenhum" />
              </Field>
            </div>

            {editando?.id && !ehDemo() && <InsumosDoProcedimento procedimentoId={editando.id} />}

            {(() => {
              const v = parseFloat(form.valor) || 0
              const c = (parseFloat(form.custo_insumos) || 0) + (parseFloat(form.custo_operacional) || 0)
              if (v <= 0) return null
              const margem = v - c
              const pct = (margem / v) * 100
              return (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, paddingTop: 12, borderTop: '1px solid var(--linha)', fontSize: 13.5 }}>
                  <span style={{ color: 'var(--texto-2)' }}>Margem estimada</span>
                  <span style={{ fontWeight: 500, color: margem >= 0 ? undefined : 'var(--erro)', fontVariantNumeric: 'tabular-nums' }}>{fmtValor(margem)} ({pct.toFixed(0)}%)</span>
                </div>
              )
            })()}

            <ModalAcoes>
              <Button type="button" variant="secondary" onClick={() => setModalAberto(false)}>Cancelar</Button>
              <Button type="submit" disabled={salvando}>
                {salvando ? 'Salvando' : (editando ? 'Salvar alterações' : 'Criar procedimento')}
              </Button>
            </ModalAcoes>
          </form>
        </Modal>
      )}
    </>
  )
}
