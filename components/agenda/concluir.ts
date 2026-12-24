/** Marcar a consulta como concluída, com um clique. Usa uma sessão do pacote do paciente, se houver. */
import { notificar } from '@/components/ui/dialogos'
import { log } from '@/lib/logger'
import { supabase } from '@/lib/supabase'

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

export async function concluirConsulta(ag: { id: string; paciente_id?: string | null }): Promise<boolean> {
  // Já concluída em outra aba: não desconta a sessão de novo
  const { data, error } = await supabase.from('agendamentos').update({ status: 'realizado' }).eq('id', ag.id).neq('status', 'realizado').select('id')
  if (error) { log.error('Erro ao concluir a consulta:', error.message); notificar('Não foi possível concluir. Confira a internet e tente de novo.', 'erro'); return false }
  if (data?.length && ag.paciente_id && !(await usarSessao(ag.paciente_id))) notificar('Consulta concluída, mas a sessão do pacote não foi descontada. Confira o pacote do paciente.', 'erro')
  else notificar('Consulta concluída')
  return true
}
