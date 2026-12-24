'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { log } from '@/lib/logger'
import { ehDemo } from '@/lib/demo'

export type PassoInicial = { id: string; titulo: string; apoio: string; feito: boolean; href: string }

/** O que falta para a clínica estar pronta, conferido nos dados reais. `null` enquanto carrega. */
export function usePrimeirosPassos(ligado = true) {
  const [passos, setPassos] = useState<PassoInicial[] | null>(null)
  useEffect(() => {
    if (!ligado) return
    carregar().then(setPassos).catch(e => { log.error('[primeiros passos]', e); setPassos([]) })
  }, [ligado])
  return passos
}

async function carregar(): Promise<PassoInicial[]> {
    if (ehDemo()) return [
      { id: 'clinica', titulo: 'Complete os dados da clínica', apoio: 'Dados completos', feito: true, href: '/minha-clinica' },
      { id: 'importar', titulo: 'Traga seus pacientes', apoio: 'Pacientes cadastrados', feito: true, href: '/pacientes' },
      { id: 'whatsapp', titulo: 'Conecte o WhatsApp', apoio: 'Atenda e confirme consultas em Mensagens', feito: false, href: '/minha-clinica?aba=canais' },
      { id: 'consulta', titulo: 'Faça uma consulta de teste', apoio: 'Fale um minuto e veja o prontuário', feito: false, href: '/nova-consulta' },
    ]
    const ca = localStorage.getItem('clinica_admin')
    const m = localStorage.getItem('medico')
    let clinicaId: string | null = null

    if (ca) {
      const admin = JSON.parse(ca)
      clinicaId = admin.clinica_id
    } else if (m) {
      const med = JSON.parse(m)
      clinicaId = med.clinica_id
    }

    if (!clinicaId) {
      return []
    }

    // Perfil da conta: autônomo/Grátis (uso individual) ou clínica com equipe
    const perfil = (() => { try { return localStorage.getItem('c360-perfil-cadastro') } catch { return null } })()
    const conta = await supabase.from('clinicas').select('nome, telefone, logo_url, email, plano, tipo').eq('id', clinicaId).single()
    const clinica: any = conta.data
    const individual = perfil === 'autonomo' || clinica?.tipo === 'autonomo' || clinica?.plano === 'gratis'

    const { data: meds } = await supabase.from('medicos').select('id, cargo').eq('clinica_id', clinicaId).eq('ativo', true)
    const idsMedicos = (meds || []).filter((x: any) => !['recepcionista', 'enfermagem'].includes(x.cargo)).map((x: any) => x.id)
    const equipe = (meds || []).length
    const nada = ['00000000-0000-0000-0000-000000000000']
    const conta0 = (r: { count: number | null; error: any }) => (r.error ? 0 : r.count || 0)

    // Só pergunta se existe: o token do WhatsApp nunca vem para o navegador
    const [wppNovo, wppAntigo, sofia, pacientes, setores, consultas] = await Promise.all([
      supabase.from('canais_conectados').select('id', { count: 'exact', head: true }).eq('canal', 'whatsapp').eq('status', 'ativo').in('medico_id', idsMedicos.length ? idsMedicos : nada),
      supabase.from('whatsapp_config').select('id', { count: 'exact', head: true }).in('medico_id', idsMedicos.length ? idsMedicos : nada).not('access_token', 'is', null).neq('access_token', ''),
      supabase.from('whatsapp_config').select('sofia_instrucoes').in('medico_id', idsMedicos.length ? idsMedicos : nada).not('sofia_instrucoes', 'is', null),
      supabase.from('pacientes').select('id', { count: 'exact', head: true }).eq('clinica_id', clinicaId),
      supabase.from('setores').select('id', { count: 'exact', head: true }).eq('clinica_id', clinicaId),
      supabase.from('consultas').select('id', { count: 'exact', head: true }).in('medico_id', idsMedicos.length ? idsMedicos : nada),
    ])
    const whatsappConectado = conta0(wppNovo as any) > 0 || conta0(wppAntigo as any) > 0
    const sofiaConfigurada = (sofia.data || []).some((c: any) => c.sofia_instrucoes.length > 10)
    const clinicaConfigurada = !!(clinica && clinica.telefone && (clinica.logo_url || clinica.email))
    const temPacientes = conta0(pacientes as any) > 0

    const semProfissional = !idsMedicos.length
    const P = {
      profissional: { id: 'profissional', titulo: 'Cadastre quem atende', apoio: 'Agenda, consultas e WhatsApp ficam no nome de um profissional', feito: !semProfissional, href: '/admin?add=medico' },
      clinica: { id: 'clinica', titulo: individual ? 'Complete os dados do consultório' : 'Complete os dados da clínica', apoio: clinicaConfigurada ? 'Dados completos' : 'Telefone, logo e endereço aparecem para o paciente', feito: clinicaConfigurada, href: '/minha-clinica' },
      equipe: { id: 'equipe', titulo: 'Convide a equipe', apoio: equipe > 1 ? `${equipe} pessoas com acesso` : 'Médicos, recepção e enfermagem, cada um com seu acesso', feito: equipe > 1, href: '/admin?add=medico' },
      salas: { id: 'salas', titulo: 'Salas de espera e TV', apoio: conta0(setores as any) > 0 ? 'Recepção e painel prontos' : 'Cadastre a sala, os consultórios e abra o painel na TV', feito: conta0(setores as any) > 0, href: '/minha-clinica?aba=atendimento' },
      whatsapp: { id: 'whatsapp', titulo: 'Conecte o WhatsApp', apoio: whatsappConectado ? 'Conversas chegando em Mensagens' : 'Atenda e confirme consultas em Mensagens', feito: whatsappConectado, href: whatsappConectado ? '/chat' : '/minha-clinica?aba=canais' },
      sofia: { id: 'sofia', titulo: 'Ensine a Sofia', apoio: sofiaConfigurada ? 'Sofia pronta para atender' : 'Horários, valores e o jeito de falar da clínica', feito: sofiaConfigurada, href: '/minha-clinica?aba=sofia' },
      importar: { id: 'importar', titulo: 'Traga seus pacientes', apoio: temPacientes ? 'Pacientes cadastrados' : 'Importe a planilha do sistema antigo', feito: temPacientes, href: '/pacientes?importar=1' },
      consulta: { id: 'consulta', titulo: 'Faça uma consulta de teste', apoio: conta0(consultas as any) > 0 ? 'Prontuário pela IA funcionando' : 'Fale um minuto e veja o prontuário', feito: conta0(consultas as any) > 0, href: '/nova-consulta' },
    }
    return individual
      ? [...(semProfissional ? [P.profissional] : []), P.clinica, P.importar, P.consulta, P.whatsapp]
      : [P.clinica, P.equipe, P.salas, P.whatsapp, P.sofia, P.importar]

}
