'use client'
/** Como o formulário aparece para o paciente, sem responder nada. Usada na lista e no editor. */
import type { Campo } from '@/lib/formularios/types'

const CAIXA: React.CSSProperties = { borderRadius: 10, border: '1px solid var(--contorno)', background: '#fff' }

export function PreviaFormulario({ nome, campos, max }: { nome: string; campos: Campo[]; max?: number }) {
  const lista = max ? campos.slice(0, max) : campos
  return (
    <div style={{ border: '1px solid var(--contorno)', borderRadius: 18, background: 'var(--apagado)', padding: 16, display: 'grid', gap: 18 }}>
      <b style={{ fontSize: 17, fontWeight: 600, letterSpacing: '-.015em', lineHeight: 1.3 }}>{nome || 'Sem nome'}</b>
      {!campos.length && <span style={{ fontSize: 13.5, color: 'var(--texto-2)' }}>Nenhuma pergunta ainda.</span>}
      {lista.map((c, i) => (
        <div key={c.id || i} style={{ display: 'grid', gap: 7 }}>
          <span style={{ fontSize: 13.5, fontWeight: 500, lineHeight: 1.4 }}>{c.label || 'Pergunta sem texto'}{c.obrigatorio && <span style={{ fontWeight: 400, color: 'var(--texto-3)' }}> (obrigatória)</span>}</span>
          {c.descricao && <span style={{ fontSize: 13, color: 'var(--texto-2)', marginTop: -4 }}>{c.descricao}</span>}
          <Resposta campo={c} />
        </div>
      ))}
      {max && campos.length > max && <span style={{ fontSize: 13, color: 'var(--texto-2)' }}>E mais {campos.length - max} {campos.length - max === 1 ? 'pergunta' : 'perguntas'}.</span>}
    </div>
  )
}

function Resposta({ campo: c }: { campo: Campo }) {
  const opcoes = (l: string[]) => <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{l.map((o, i) => <span key={i} style={{ ...CAIXA, padding: '6px 11px', fontSize: 13, color: 'var(--texto-2)' }}>{o}</span>)}</span>
  if (c.tipo === 'select' || c.tipo === 'multipla') return opcoes(c.opcoes || [])
  if (c.tipo === 'sim_nao') return opcoes(['Sim', 'Não'])
  if (c.tipo === 'escala') {
    const nums: string[] = []
    for (let n = c.min ?? 0; n <= (c.max ?? 10) && nums.length < 21; n += c.passo || 1) nums.push(String(n))
    return opcoes(nums)
  }
  return <span style={{ ...CAIXA, height: c.tipo === 'textarea' ? 68 : 38, display: 'block', boxSizing: 'border-box', padding: '9px 12px', fontSize: 13, color: 'var(--texto-3)', overflow: 'hidden' }}>{c.placeholder || (c.tipo === 'data' ? 'dia/mês/ano' : '')}</span>
}
