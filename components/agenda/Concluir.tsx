'use client'
/** Marcar como concluída: registra o valor cobrado e usa uma sessão do pacote do paciente, se houver. */
import { useEffect, useState } from 'react'
import { Button, Chip, Field, Input, Modal, SegmentedControl } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { avisoDemo } from '@/lib/demo'
import { log } from '@/lib/logger'
import { supabase } from '@/lib/supabase'

const FORMAS = [
  { v: 'pix', l: 'Pix' }, { v: 'cartao_credito', l: 'Cartão de crédito' }, { v: 'cartao_debito', l: 'Cartão de débito' },
  { v: 'dinheiro', l: 'Dinheiro' }, { v: 'transferencia', l: 'Transferência' }, { v: 'boleto', l: 'Boleto' },
]

/** Usa 1 sessão do pacote ativo, se houver. Só grava se ninguém usou outra no meio tempo; aí lê de novo. */
async function usarSessao(pacienteId: string): Promise<boolean> {
  for (let i = 0; i < 3; i++) {
    const { data, error } = await supabase.from('financeiro_pacotes')
      .select('id, sessoes_usadas, total_sessoes').eq('paciente_id', pacienteId).eq('status', 'ativo').order('criado_em', { ascending: true }).limit(1)
    if (error) return false
    const p: any = data?.[0]
    if (!p || p.sessoes_usadas >= p.total_sessoes) return true
    const usadas = p.sessoes_usadas + 1
    const r = await supabase.from('financeiro_pacotes')
      .update({ sessoes_usadas: usadas, status: usadas >= p.total_sessoes ? 'concluido' : 'ativo', atualizado_em: new Date().toISOString() })
      .eq('id', p.id).eq('sessoes_usadas', p.sessoes_usadas).select('id')
    if (r.error) return false
    if (r.data?.length) return true
  }
  return false
}

export function Concluir({ ag, demo, onClose, onSaved }: { ag: any; demo: boolean; onClose: () => void; onSaved: () => void }) {
  const [valor, setValor] = useState('')
  const [sugestao, setSugestao] = useState<number | null>(null)
  const [metodoPag, setMetodoPag] = useState('pix')
  const [statusPag, setStatusPag] = useState<'recebido' | 'pendente'>('recebido')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  // Valor do procedimento ligado ao horário, quando houver
  useEffect(() => {
    if (demo || !ag.procedimento_id) return
    let vale = true
    supabase.from('procedimentos').select('valor, nome').eq('id', ag.procedimento_id).maybeSingle().then(({ data }) => {
      if (vale && data?.valor) { setSugestao(Number(data.valor)); setValor(v => v || String(data.valor).replace('.', ',')) }
    })
    return () => { vale = false }
  }, [ag.procedimento_id, demo])

  const salvar = async () => {
    setErro('')
    const valorNum = parseFloat(valor.replace(',', '.'))
    if (isNaN(valorNum) || valorNum < 0) { setErro('Digite o valor cobrado. Se não houve cobrança, digite 0.'); return }
    if (demo) { avisoDemo(); onSaved(); return }
    setSalvando(true)
    try {
      const { error: errAg } = await supabase.from('agendamentos').update({ status: 'realizado' }).eq('id', ag.id)
      if (errAg) { log.error('Erro ao atualizar agendamento:', errAg.message); setErro('Não foi possível salvar. Confira a internet e tente de novo.'); return }

      if (ag.paciente_id && !(await usarSessao(ag.paciente_id))) notificar('Consulta concluída, mas a sessão do pacote não foi descontada. Confira o pacote do paciente.', 'erro')

      if (valorNum > 0) {
        // Agendamento não guarda a clínica: vem do profissional
        const { data: med } = ag.medico_id ? await supabase.from('medicos').select('clinica_id').eq('id', ag.medico_id).maybeSingle() : { data: null }
        const clinicaId = (med as any)?.clinica_id || null
        let semValor = false
        if (clinicaId) {
          const { data: cats } = await supabase.from('financeiro_categorias')
            .select('id, nome').eq('clinica_id', clinicaId).eq('tipo', 'receita').eq('ativo', true).order('nome')
          const categoria = cats?.find((c: any) => String(c.nome).toLowerCase() === 'consulta') || cats?.[0]
          const base = ag.titulo || ag.tipo || 'Consulta', nome = ag.pacientes?.nome || ''
          const { error: errMov } = await supabase.from('financeiro_movimentacoes').insert({
            clinica_id: clinicaId, tipo: 'receita', valor: valorNum, descricao: nome ? `${base} - ${nome}` : base,
            data_movimentacao: new Date(ag.data_hora || Date.now()).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }),
            categoria_id: categoria?.id || null, metodo_pagamento: metodoPag, status: statusPag,
            paciente_id: ag.paciente_id || null, medico_id: ag.medico_id || null, agendamento_id: ag.id,
          })
          if (errMov) { log.error('Erro ao criar movimentação financeira:', errMov.message); semValor = true }
        } else semValor = true
        if (semValor) {
          // A consulta já foi concluída: fecha para não usar outra sessão do pacote ao tentar de novo
          notificar('Consulta concluída, mas o valor cobrado não foi registrado. Anote o valor para lançar depois.', 'erro')
          onSaved(); return
        }
      }
      notificar('Consulta concluída')
      onSaved()
    } finally { setSalvando(false) }
  }

  return (
    <Modal titulo="Concluir consulta" onClose={onClose} largura={460}
      rodape={<><Button variant="secondary" onClick={onClose} disabled={salvando}>Cancelar</Button><Button onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Concluir consulta'}</Button></>}>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 16 }}>
        <Field label="Valor cobrado" hint={sugestao !== null ? `O procedimento custa R$ ${sugestao.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.` : 'Se não houve cobrança, digite 0.'}>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--texto-3)' }}>R$</span>
            <Input aria-label="Valor cobrado em reais" inputMode="decimal" value={valor} onChange={e => setValor(e.target.value.replace(/[^0-9,]/g, ''))} placeholder="0,00" style={{ paddingLeft: 40 }} autoFocus />
          </div>
        </Field>
        <Field label="Forma de pagamento">
          <div role="group" aria-label="Forma de pagamento" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {FORMAS.map(o => <Chip key={o.v} ativo={metodoPag === o.v} onClick={() => setMetodoPag(o.v)}>{o.l}</Chip>)}
          </div>
        </Field>
        <Field label="Pagamento">
          <SegmentedControl stretch options={[{ value: 'recebido', label: 'Já recebido' }, { value: 'pendente', label: 'A receber' }]} value={statusPag} onChange={setStatusPag} />
        </Field>
        {erro && <div role="alert" style={{ background: 'var(--status-danger-bg)', color: 'var(--erro)', padding: 12, borderRadius: 10, fontSize: 13 }}>{erro}</div>}
      </div>
    </Modal>
  )
}
