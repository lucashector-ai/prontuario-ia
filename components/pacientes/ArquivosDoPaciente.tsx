'use client'
/** Ficha do paciente: arquivos que ele enviou pelo portal e documentos emitidos para ele. */
import { useEffect, useState } from 'react'
import { FileText, Paperclip } from '@/components/icones'
import { Card, Icon } from '@/components/ui'

type Dados = { anexos: { id: string; nome_arquivo: string; criado_em: string; url: string | null }[]; documentos: { id: string; titulo: string; criado_em: string; liberado_portal?: boolean }[] }

export function ArquivosDoPaciente({ pacienteId }: { pacienteId: string }) {
  const [d, setD] = useState<Dados | null>(null)
  useEffect(() => {
    fetch(`/api/pacientes/${pacienteId}/arquivos`).then(r => r.ok ? r.json() : null).then(setD).catch(() => {})
  }, [pacienteId])
  if (!d || (!d.anexos.length && !d.documentos.length)) return null
  const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  return (
    <Card padding={0}>
      <div style={{ padding: '14px 20px 6px' }}><h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, letterSpacing: '-.01em' }}>Arquivos e documentos</h2></div>
      <ul style={{ listStyle: 'none', margin: 0, padding: '0 20px 10px' }}>
        {d.anexos.map(a => <li key={a.id} style={LINHA}><Icon icon={Paperclip} size={17} color="var(--icone)" />
          <span style={NOME}>{a.url ? <a href={a.url} target="_blank" rel="noreferrer" style={{ color: 'var(--azul-texto)', fontWeight: 500 }}>{a.nome_arquivo}</a> : a.nome_arquivo}</span>
          <span style={{ color: 'var(--texto-3)', fontSize: 13 }}>Enviado pelo paciente em {data(a.criado_em)}</span></li>)}
        {d.documentos.map(x => <li key={x.id} style={LINHA}><Icon icon={FileText} size={17} color="var(--icone)" /><span style={NOME}>{x.titulo}</span><span style={{ color: 'var(--texto-3)', fontSize: 13 }}>{x.liberado_portal === false ? 'Feito em' : 'No portal desde'} {data(x.criado_em)}</span></li>)}
      </ul>
    </Card>
  )
}

const LINHA: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: '4px 10px', flexWrap: 'wrap', padding: '10px 0', borderTop: '1px solid var(--linha)', fontSize: 13.5 }
const NOME: React.CSSProperties = { flex: '1 1 180px', minWidth: 0, overflowWrap: 'anywhere' }
