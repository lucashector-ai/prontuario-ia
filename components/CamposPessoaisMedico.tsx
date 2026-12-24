'use client'
import { Field, Input } from '@/components/ui'

interface Props {
  cpf: string
  data_nascimento: string
  onChange: (campo: 'cpf' | 'data_nascimento', valor: string) => void
}

export function formatarCPF(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 3) return d
  if (d.length <= 6) return d.slice(0, 3) + '.' + d.slice(3)
  if (d.length <= 9) return d.slice(0, 3) + '.' + d.slice(3, 6) + '.' + d.slice(6)
  return d.slice(0, 3) + '.' + d.slice(3, 6) + '.' + d.slice(6, 9) + '-' + d.slice(9)
}

export function CamposPessoaisMedico({ cpf, data_nascimento, onChange }: Props) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
      <Field label="CPF (opcional)">
        <Input aria-label="CPF" inputMode="numeric" value={cpf} onChange={e => onChange('cpf', formatarCPF(e.target.value))} placeholder="123.456.789-10" maxLength={14} />
      </Field>
      <Field label="Nascimento (opcional)">
        <Input aria-label="Data de nascimento" type="date" value={data_nascimento} onChange={e => onChange('data_nascimento', e.target.value)} />
      </Field>
    </div>
  )
}
