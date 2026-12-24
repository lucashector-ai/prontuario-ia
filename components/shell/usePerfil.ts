'use client'
import { useEffect, useState } from 'react'
import { ehAtendente } from '@/lib/sessao'
import { ehApoio } from '@/lib/cargos'
import { recursoLiberado } from '@/lib/planos'
import { usePlano } from '@/lib/usePlano'
import { ehDemo, MEDICO_DEMO } from '@/lib/demo'

/** Quem está logado, do jeito que o menu precisa saber. Usado por Sidebar, BottomNav, busca e Configurações. */
export type Perfil = {
  pronto: boolean
  usuario: any            // médico, equipe ou administrador da clínica
  adminClinica: boolean   // conta da clínica (clinica_admins)
  gestor: boolean         // conta da clínica ou médico com cargo admin
  apoio: boolean          // recepção e enfermagem
  enfermagem: boolean
  atendente: boolean      // só atende o chat
  gratis: boolean
  fila: boolean           // o plano inclui recepção, fila e consultório
}

export function usePerfil(): Perfil {
  const plano = usePlano()
  const [p, setP] = useState<Omit<Perfil, 'gratis' | 'fila'>>({ pronto: false, usuario: null, adminClinica: false, gestor: false, apoio: false, enfermagem: false, atendente: false })
  useEffect(() => {
    if (ehDemo()) { setP({ pronto: true, usuario: MEDICO_DEMO, adminClinica: false, gestor: true, apoio: false, enfermagem: false, atendente: false }); return }
    try {
      const ca = JSON.parse(localStorage.getItem('clinica_admin') || 'null')
      const m = ca ? null : JSON.parse(localStorage.getItem('medico') || 'null')
      setP({
        pronto: true, usuario: ca || m, adminClinica: !!ca, gestor: !!ca || m?.cargo === 'admin',
        apoio: ehApoio(m?.cargo), enfermagem: m?.cargo === 'enfermagem', atendente: ehAtendente(),
      })
    } catch { setP(x => ({ ...x, pronto: true })) }
  }, [])
  return { ...p, gratis: plano === 'gratis', fila: recursoLiberado(plano, 'atendimento') }
}
