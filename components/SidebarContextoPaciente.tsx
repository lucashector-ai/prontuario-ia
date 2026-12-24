'use client'

import React, { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { TriangleAlert } from '@/components/icones'
import { Icon, Modal } from '@/components/ui'
import { ehDemo } from '@/lib/demo'
import { consultasDemo, pacienteDemo } from '@/lib/demo-dados'

type Props = {
  pacienteId: string | null
  medicoId: string
}

export function SidebarContextoPaciente({ pacienteId, medicoId }: Props) {
  const [paciente, setPaciente] = useState<any>(null)
  const [consultas, setConsultas] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [consultaAberta, setConsultaAberta] = useState<any>(null)

  useEffect(() => {
    if (!pacienteId) { setLoading(false); setPaciente(null); setConsultas([]); return }
    let cancelado = false
    ;(async () => {
      setLoading(true)
      if (ehDemo()) {
        // Demonstração: paciente fictício, sem banco
        const pd = pacienteDemo(pacienteId)
        setPaciente(pd); setConsultas(pd ? consultasDemo(pd) : []); setLoading(false)
        return
      }
      const [{ data: p }, { data: cs }] = await Promise.all([
        supabase.from('pacientes').select('*').eq('id', pacienteId).single(),
        supabase.from('consultas').select('id, criado_em, hipoteses, cids, avaliacao, plano, receita').eq('paciente_id', pacienteId).order('criado_em', { ascending: false }).limit(5),
      ])
      if (cancelado) return
      setPaciente(p)
      setConsultas(cs || [])
      setLoading(false)
    })()
    return () => { cancelado = true }
  }, [pacienteId, medicoId])

  if (!pacienteId) {
    return <p style={{ fontSize: 13.5, color: 'var(--texto-2)', margin: 0, lineHeight: 1.5 }}>Escolha o paciente para ver alergias, remédios e consultas anteriores.</p>
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {[1, 2, 3].map(i => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="c360-skel" style={{ height: 10, width: '40%', borderRadius: 5 }} />
            <div className="c360-skel" style={{ height: 12, width: '80%', borderRadius: 5 }} />
          </div>
        ))}
      </div>
    )
  }

  const fmtData = (d: string) => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
  const primeiraHipotese = (h: any) => {
    if (!h) return null
    if (Array.isArray(h) && h.length > 0) return h[0]?.descricao || h[0]?.titulo || (typeof h[0] === 'string' ? h[0] : null)
    if (typeof h === 'string') return h
    return null
  }

  const alergiasArr = paciente?.alergias ? (Array.isArray(paciente.alergias) ? paciente.alergias : String(paciente.alergias).split(',').map((a: string) => a.trim()).filter(Boolean)) : []
  const comorbidadesArr = paciente?.comorbidades ? (Array.isArray(paciente.comorbidades) ? paciente.comorbidades : String(paciente.comorbidades).split(',').map((c: string) => c.trim()).filter(Boolean)) : []
  const medicacoesArr = paciente?.medicamentos_uso ? String(paciente.medicamentos_uso).split('\n').map((m: string) => m.trim()).filter(Boolean) : []
  const totalConsultas = consultas.length

  const construirResumo = () => {
    const partes: string[] = []
    if (comorbidadesArr.length > 0) {
      partes.push(comorbidadesArr.length === 1 ? comorbidadesArr[0] : comorbidadesArr.slice(0, 2).join(' e ') + (comorbidadesArr.length > 2 ? ' entre outros' : ''))
    }
    if (medicacoesArr.length > 0) {
      partes.push(medicacoesArr.length + (medicacoesArr.length === 1 ? ' remédio em uso' : ' remédios em uso'))
    }
    if (totalConsultas > 0) {
      const ultima = consultas[0]
      const dias = Math.floor((Date.now() - new Date(ultima.criado_em).getTime()) / (1000 * 60 * 60 * 24))
      if (dias === 0) partes.push('última consulta hoje')
      else if (dias === 1) partes.push('última consulta ontem')
      else if (dias < 30) partes.push('última consulta há ' + dias + ' dias')
      else partes.push('última consulta em ' + fmtData(ultima.criado_em))
    }
    if (partes.length === 0) return 'Primeira consulta. Sem histórico cadastrado.'
    return partes.join(', ').replace(/^./, c => c.toUpperCase()) + '.'
  }

  const lista = (itens: string[]) => <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 4 }}>{itens.map((t, i) => <li key={i}>{t.replace(/^[•\-*]\s*/, '')}</li>)}</ul>

  return (
    <div style={{ display: 'grid', gap: 16, fontSize: 14, lineHeight: 1.5 }}>
      <p style={{ margin: 0 }}>{construirResumo()}</p>

      <section>
        <h3 style={{ ...ROTULO, ...(alergiasArr.length ? { color: 'var(--erro)' } : {}) }}>{alergiasArr.length > 0 && <Icon icon={TriangleAlert} size={15} />}Alergias</h3>
        {alergiasArr.length ? <div style={{ color: 'var(--erro)', fontWeight: 600 }}>{lista(alergiasArr)}</div> : <span style={{ color: 'var(--texto-2)' }}>Nenhuma registrada</span>}
      </section>
      {comorbidadesArr.length > 0 && <section><h3 style={ROTULO}>Problemas de saúde</h3>{lista(comorbidadesArr)}</section>}
      <section><h3 style={ROTULO}>Remédios em uso</h3>{medicacoesArr.length ? lista(medicacoesArr) : <span style={{ color: 'var(--texto-2)' }}>Nenhum registrado</span>}</section>

      <section>
        <h3 style={ROTULO}>Últimas consultas</h3>
        {!consultas.length ? <span style={{ color: 'var(--texto-2)' }}>Nenhuma ainda</span> : consultas.slice(0, 3).map(c => {
          const hip = primeiraHipotese(c.hipoteses)
          const cid = c.cids && Array.isArray(c.cids) && c.cids[0]
          return (
            <button key={c.id} type="button" onClick={() => setConsultaAberta(c)} style={{ display: 'block', width: '100%', padding: '8px 0', border: 0, borderTop: '1px solid var(--linha)', background: 'none', font: 'inherit', textAlign: 'left', color: 'var(--texto)', cursor: 'pointer' }}>
              <span style={{ color: 'var(--azul-texto)', fontWeight: 500 }}>{fmtData(c.criado_em)}</span>{cid && <span style={{ color: 'var(--texto-2)' }}>, CID {cid.codigo || cid}</span>}
              {hip && <span style={{ display: 'block', fontSize: 13, color: 'var(--texto-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{hip}</span>}
            </button>
          )
        })}
      </section>

      {consultaAberta && (
        <Modal titulo={'Consulta de ' + fmtData(consultaAberta.criado_em)} onClose={() => setConsultaAberta(null)} largura={540}>
          <div style={{ display: 'grid', gap: 16, fontSize: 14, lineHeight: 1.6 }}>
            {!consultaAberta.avaliacao && !consultaAberta.plano && <p style={{ margin: 0, color: 'var(--texto-2)' }}>Esta consulta não tem avaliação nem plano registrados.</p>}
            {([['Avaliação', consultaAberta.avaliacao], ['Plano', consultaAberta.plano]] as [string, string][]).map(([t, v]) => v && <section key={t}><h3 style={ROTULO}>{t}</h3><p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{v}</p></section>)}
          </div>
        </Modal>
      )}
    </div>
  )
}

const ROTULO: React.CSSProperties = { margin: '0 0 4px', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 500, color: 'var(--texto-2)' }
