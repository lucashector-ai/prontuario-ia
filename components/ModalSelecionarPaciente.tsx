'use client'

import { useState } from 'react'
import { UserPlus } from '@/components/icones'
import { comDemo } from '@/lib/demo'
import { tokens } from '@/lib/design-tokens'
import { Avatar, Button, EmptyState, Icon, Modal, SearchInput } from '@/components/ui'

const T = tokens

type Paciente = {
  id: string
  nome: string
  telefone?: string
  cpf?: string
}

type Props = {
  pacientes: Paciente[]
  onSelecionar: (p: Paciente | null) => void
  onFechar: () => void
  permitirAvulsa?: boolean
  titulo?: string
}

export function ModalSelecionarPaciente({ pacientes, onSelecionar, onFechar, permitirAvulsa = true, titulo = 'Selecionar paciente' }: Props) {
  const [busca, setBusca] = useState('')

  const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const termo = plano(busca.trim()), digitos = busca.replace(/\D/g, '')
  const filtrados = termo
    ? pacientes.filter(p => plano(p.nome || '').includes(termo) || (digitos.length > 2 && (p.cpf || '').replace(/\D/g, '').includes(digitos)))
    : pacientes

  return (
    <Modal titulo={titulo} onClose={onFechar} largura={480}>
      <p style={{ fontSize: 12.5, color: T.text.quaternary, margin: '-6px 0 12px' }}>
        {pacientes.length} {pacientes.length === 1 ? 'paciente cadastrado' : 'pacientes cadastrados'}
      </p>

      <SearchInput value={busca} onChange={setBusca} placeholder="Buscar por nome ou CPF" autoFocus />

      <div style={{ marginTop: 8, maxHeight: '48vh', minHeight: 200, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
        {pacientes.length === 0 ? (
          <EmptyState
            icon={UserPlus}
            titulo="Nenhum paciente cadastrado"
            acao={<a href={comDemo('/pacientes')} style={{ fontSize: 13, color: 'var(--azul-texto)', fontWeight: 500, textDecoration: 'none' }}>Cadastrar primeiro paciente</a>}
          />
        ) : filtrados.length === 0 ? (
          <p style={{ fontSize: 13.5, color: T.text.tertiary, padding: 24, textAlign: 'center', margin: 0 }}>Ninguém encontrado com “{busca}”. Confira o nome ou o CPF.</p>
        ) : (
          filtrados.map(p => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelecionar(p)}
              onMouseEnter={e => (e.currentTarget.style.background = T.bg.hover)}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              style={{
                font: 'inherit', textAlign: 'left', border: 0, background: 'transparent', cursor: 'pointer', boxSizing: 'border-box', width: '100%',
                display: 'flex', alignItems: 'center', gap: 12, padding: 8, minHeight: 46, borderRadius: 10,
              }}
            >
              <Avatar nome={p.nome} size={30} />
              <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.3, minWidth: 0 }}>
                <span style={{ fontSize: 13.5, fontWeight: 500, color: T.text.primary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.nome}</span>
                {p.telefone && <span style={{ fontSize: 12, color: T.text.quaternary }}>{p.telefone}</span>}
              </span>
            </button>
          ))
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 12, paddingTop: 12, borderTop: `1px solid ${T.border.muted}` }}>
        <a href={comDemo('/pacientes')} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--azul-texto)', fontWeight: 500, textDecoration: 'none' }}>
          <Icon icon={UserPlus} size={15} />
          Cadastrar novo paciente
        </a>
        {permitirAvulsa && (
          <Button variant="secondary" size="sm" onClick={() => onSelecionar(null)}>Sem paciente</Button>
        )}
      </div>
    </Modal>
  )
}
