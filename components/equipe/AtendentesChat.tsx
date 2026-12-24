'use client'
/**
 * Atendentes do chat: pessoas que só respondem as conversas (WhatsApp, Instagram, Messenger),
 * sem acesso a agenda nem prontuário. Cada atendente fica ligado à caixa de um médico.
 * Entram por /login-atendente.
 */
import { useEffect, useState } from 'react'
import { Headset, Trash2, UserPlus } from '@/components/icones'
import { tokens as T } from '@/lib/design-tokens'
import { Avatar, Button, EmptyState, Field, Input, Modal, ModalAcoes, Select } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { SenhaStrength, senhaEhForte } from '@/components/SenhaStrength'
import { avisoDemo, ehDemo } from '@/lib/demo'

type Atendente = { id: string; nome: string; email: string; cargo: string; ativo: boolean; medico_id?: string }

export function AtendentesChat({ medicos }: { medicos: { id: string; nome: string }[] }) {
  const [lista, setLista] = useState<(Atendente & { caixa: string })[] | null>(null)
  const [novo, setNovo] = useState(false)
  const [form, setForm] = useState({ nome: '', email: '', senha: '', medico_id: '' })
  const [salvando, setSalvando] = useState(false)

  async function carregar() {
    if (ehDemo()) { setLista([{ id: 'demo-at-1', nome: 'Carla Nogueira', email: 'carla.atendimento@exemplo.com.br', cargo: 'atendente', ativo: true, medico_id: medicos[0]?.id, caixa: medicos[0]?.nome || 'Dra. Helena Duarte' }]); return }
    const todas = await Promise.all(medicos.map(async m => {
      const r = await fetch('/api/atendentes?medico_id=' + m.id).then(r => r.json()).catch(() => ({ atendentes: [] }))
      return (r.atendentes || []).map((a: Atendente) => ({ ...a, medico_id: m.id, caixa: m.nome }))
    }))
    setLista(todas.flat().filter((a: Atendente) => a.ativo !== false))
  }
  useEffect(() => { if (medicos.length) carregar(); else setLista([]) }, [medicos.map(m => m.id).join()]) // eslint-disable-line react-hooks/exhaustive-deps

  async function criar() {
    if (!form.nome.trim() || !form.email.trim() || !form.medico_id) return notificar('Preencha nome, e-mail e a caixa de mensagens', 'erro')
    if (!senhaEhForte(form.senha)) return notificar('A senha precisa de 8 caracteres ou mais, com maiúscula, minúscula e número', 'erro')
    if (ehDemo()) { setNovo(false); setForm({ nome: '', email: '', senha: '', medico_id: '' }); avisoDemo(); return }
    setSalvando(true)
    try {
      const r = await fetch('/api/atendentes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, email: form.email.trim().toLowerCase() }) })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error)
      notificar(`${form.nome} já pode entrar em /login-atendente com esse e-mail e senha`)
      setNovo(false); setForm({ nome: '', email: '', senha: '', medico_id: '' }); carregar()
    } catch (e: any) { notificar(e.message || 'Não foi possível cadastrar', 'erro') } finally { setSalvando(false) }
  }

  async function desativar(a: Atendente) {
    if (ehDemo()) { setLista(l => (l || []).filter(x => x.id !== a.id)); avisoDemo(); return }
    const r = await fetch('/api/atendentes?id=' + a.id, { method: 'DELETE' }).catch(() => null)
    if (!r?.ok) return notificar(`O acesso de ${a.nome} não foi tirado. Tente de novo.`, 'erro')
    notificar(`${a.nome} não tem mais acesso às mensagens`); carregar()
  }

  return (
    <div style={{ borderTop: `1px solid ${T.border.muted}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 18px', flexWrap: 'wrap' }}>
        <span style={{ flex: 1, fontSize: 13, color: T.text.secondary, minWidth: 220 }}>Só respondem as mensagens. Não veem agenda nem prontuário. Entram pela página “Entrar como atendente”.</span>
        <Button size="sm" variant="secondary" icon={UserPlus} onClick={() => setNovo(true)} disabled={!medicos.length}>Adicionar atendente</Button>
      </div>
      {lista === null ? <div style={{ padding: '0 18px 18px' }}><span className="c360-skel" style={{ display: 'block', height: 44, borderRadius: 10 }} /></div>
        : lista.length === 0 ? <EmptyState icon={Headset} titulo="Nenhum atendente de mensagens" descricao="Útil quando alguém só cuida do WhatsApp e das redes, sem mexer na agenda." />
        : lista.map(a => (
          <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 18px', borderTop: `1px solid ${T.border.muted}` }}>
            <Avatar nome={a.nome} size={34} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 500 }}>{a.nome}</div>
              <div style={{ fontSize: 13, color: T.text.tertiary, overflowWrap: 'anywhere' }}>{a.email}, caixa de {a.caixa}</div>
            </div>
            <Button size="sm" variant="ghost" icon={Trash2} onClick={() => desativar(a)}>Tirar acesso</Button>
          </div>
        ))}
      {novo && (
        <Modal titulo="Adicionar atendente de mensagens" onClose={() => setNovo(false)} largura={460}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Field label="Nome"><Input aria-label="Nome" value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} placeholder="Ex.: Paula Lima" /></Field>
            <Field label="E-mail para entrar"><Input aria-label="E-mail" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /></Field>
            <Field label="Caixa de mensagens" hint="De qual médico são as conversas que essa pessoa atende.">
              <Select aria-label="Caixa de mensagens" value={form.medico_id} onChange={e => setForm(f => ({ ...f, medico_id: e.target.value }))}>
                <option value="">Escolha</option>
                {medicos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
              </Select>
            </Field>
            <Field label="Senha inicial"><Input aria-label="Senha inicial" type="text" value={form.senha} onChange={e => setForm(f => ({ ...f, senha: e.target.value }))} autoComplete="new-password" /><SenhaStrength senha={form.senha} /></Field>
          </div>
          <ModalAcoes>
            <Button variant="secondary" onClick={() => setNovo(false)}>Voltar</Button>
            <Button onClick={criar} disabled={salvando}>{salvando ? 'Salvando' : 'Cadastrar'}</Button>
          </ModalAcoes>
        </Modal>
      )}
    </div>
  )
}
