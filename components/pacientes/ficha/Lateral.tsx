'use client'
/** Coluna lateral da ficha: o que não pode passar batido (alergias, problemas, medicamentos) e o cadastro. */
import { TriangleAlert } from '@/components/icones'
import { Card, Icon } from '@/components/ui'
import { normalizarConvenio } from '@/lib/convenios'
import { Pares } from '../base'
import { nascimentoBR } from '../formatos'

/** Uma linha por item, sem repetir: o campo é texto livre, separado por linha ou ponto e vírgula. */
export const separar = (t?: string | null) => Array.from(new Set(String(t || '').split(/\n|;/).map(s => s.replace(/^[•\-*]\s*/, '').trim()).filter(Boolean).map(s => s.charAt(0).toUpperCase() + s.slice(1))))

export function Lateral({ p, idade, onEditar }: { p: any; idade: number | null; onEditar: () => void }) {
  const alergias = separar(p.alergias), problemas = separar(p.comorbidades), uso = separar(p.medicamentos_uso)
  return (
    <aside className="gc-coluna gc-lado ficha-lado">
      <Card>
        <Titulo onEditar={onEditar} oQue="alergias">Alergias</Titulo>
        {alergias.length ? <ul>{alergias.map(a => <li key={a} style={{ display: 'flex', gap: 8, color: 'var(--erro)', fontWeight: 600 }}><Icon icon={TriangleAlert} size={17} style={{ flexShrink: 0, marginTop: 1 }} />{a}</li>)}</ul>
          : <p className="gc-apoio" style={{ marginTop: 8 }}>Nenhuma registrada. Confirme com o paciente.</p>}
      </Card>
      <Card>
        <Titulo onEditar={onEditar} oQue="problemas ativos">Problemas ativos</Titulo>
        {problemas.length ? <ul>{problemas.map(a => <li key={a}>{a}</li>)}</ul> : <p className="gc-apoio" style={{ marginTop: 8 }}>Nada registrado.</p>}
      </Card>
      <Card>
        <Titulo onEditar={onEditar} oQue="medicamentos em uso">Em uso</Titulo>
        {uso.length ? <ul>{uso.map(a => <li key={a} style={{ fontWeight: 500 }}>{a}</li>)}</ul> : <p className="gc-apoio" style={{ marginTop: 8 }}>Nada registrado.</p>}
      </Card>
      <Card>
        <div style={{ marginBottom: 12 }}><Titulo onEditar={onEditar} oQue="cadastro">Cadastro</Titulo></div>
        <Pares itens={[
          ['Telefone', p.telefone], ['Nascimento', p.data_nascimento && `${nascimentoBR(p.data_nascimento)}${idade !== null ? ` (${idade} anos)` : ''}`], ['CPF', p.cpf], ['Email', p.email],
          ['Convênio', normalizarConvenio(p.convenio)], ['Carteirinha', p.nr_carteirinha], ['Endereço', p.endereco], ['Cidade', p.cidade],
        ]} />
      </Card>
    </aside>
  )
}

function Titulo({ children, oQue, onEditar }: { children: React.ReactNode; oQue: string; onEditar: () => void }) {
  return <div style={{ display: 'flex', alignItems: 'center' }}><h2 className="gc-h2" style={{ flex: 1 }}>{children}</h2><button type="button" className="gc-link" aria-label={`Editar ${oQue}`} onClick={onEditar}>Editar</button></div>
}
