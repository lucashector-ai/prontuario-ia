'use client'
/** Escolha de paciente por nome ou telefone, usada em retorno, orçamento e envio de formulário. */
import { useState } from 'react'
import { Avatar, Button, SearchInput } from '@/components/ui'
import { telefoneBonito } from '@/components/retornos/datas'

export type PacienteLeve = { id: string; nome: string; telefone: string | null; email?: string | null }
const limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function EscolherPaciente({ pacientes, valor, onEscolher, fixo, autoFocus = true }: { pacientes: PacienteLeve[] | null; valor: PacienteLeve | null; onEscolher: (p: PacienteLeve | null) => void; fixo?: boolean; autoFocus?: boolean }) {
  const [busca, setBusca] = useState('')
  const q = limpo(busca.trim()), dig = busca.replace(/\D/g, '')
  const achados = (pacientes || []).filter(p => !q || limpo(p.nome || '').includes(q) || (dig.length >= 3 && (p.telefone || '').replace(/\D/g, '').includes(dig))).slice(0, 6)
  if (valor) return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px 8px 12px', border: '1px solid var(--contorno)', borderRadius: 12 }}>
      <Avatar nome={valor.nome} size={32} />
      <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 500 }}>{valor.nome}<span style={{ display: 'block', fontSize: 13, fontWeight: 400, color: 'var(--texto-2)' }}>{telefoneBonito(valor.telefone)}</span></span>
      {!fixo && <Button type="button" size="sm" variant="ghost" onClick={() => { onEscolher(null); setBusca('') }}>Trocar</Button>}
    </div>
  )
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <SearchInput value={busca} onChange={setBusca} placeholder="Buscar por nome ou telefone" autoFocus={autoFocus} />
      <div style={{ border: '1px solid var(--contorno)', borderRadius: 12, padding: 4, maxHeight: 270, overflowY: 'auto' }} aria-live="polite">
        {!pacientes ? [0, 1, 2].map(i => <div key={i} className="c360-skel" style={{ height: 34, margin: 6, borderRadius: 8 }} />)
          : !achados.length ? <p style={{ margin: 0, padding: 14, fontSize: 13.5, color: 'var(--texto-2)' }}>{pacientes.length ? 'Ninguém com esse nome ou telefone.' : 'Nenhum paciente cadastrado ainda.'}</p>
            : achados.map(p => (
              <button key={p.id} type="button" className="gc-item" onClick={() => onEscolher(p)}>
                <Avatar nome={p.nome} size={28} /><span style={{ flex: 1, minWidth: 0, fontWeight: 500 }}>{p.nome}</span><span style={{ fontSize: 13, color: 'var(--texto-2)' }}>{telefoneBonito(p.telefone)}</span>
              </button>
            ))}
      </div>
    </div>
  )
}
