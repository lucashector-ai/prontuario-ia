'use client'
import { Suspense, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { VisaoGeral } from '@/components/minha-clinica/VisaoGeral'
import { Procedimentos } from '@/components/minha-clinica/Procedimentos'
import { Lgpd } from '@/components/minha-clinica/Lgpd'
import { Automacoes } from '@/components/minha-clinica/Automacoes'
import PainelAuditoria from '@/components/auditoria/PainelAuditoria'
import ConectarCanais from '@/components/canais/ConectarCanais'
import { Sofia } from '@/components/minha-clinica/Sofia'
import ConfigAtendimento from '@/components/atendimento/ConfigAtendimento'
import { Unidades } from '@/components/minha-clinica/Unidades'
import { SalasEquipamentos } from '@/components/minha-clinica/SalasEquipamentos'
import { ABAS_CLINICA, abaDaClinica } from '@/components/minha-clinica/abas'
import { PaginaConfig } from '@/components/configuracoes/base'
import { usePageHeader } from '@/components/shell/header-context'
import { ehDemo } from '@/lib/demo'

// As partes ficam na navegação lateral (components/shell/NavConfiguracoes.tsx)
function Conteudo() {
  const aba = abaDaClinica(useSearchParams().get('aba'))
  usePageHeader(ABAS_CLINICA.find(a => a.id === aba)!.label)
  return (
    <PaginaConfig>
      {aba === 'visao' && <VisaoGeral />}
      {aba === 'unidades' && <Unidades />}
      {aba === 'atendimento' && <ConfigAtendimento />}
      {aba === 'salas' && <SalasEquipamentos />}
      {aba === 'canais' && <ConectarCanais />}
      {aba === 'procedimentos' && <Procedimentos />}
      {aba === 'sofia' && <Sofia />}
      {aba === 'automacoes' && <Automacoes />}
      {aba === 'lgpd' && <><Lgpd /><PainelAuditoria /></>}
    </PaginaConfig>
  )
}

export default function MinhaClinicaPage() {
  const router = useRouter()
  useEffect(() => {
    if (ehDemo()) return // demonstração: partes com dados de exemplo
    if (!localStorage.getItem('clinica_admin') && !localStorage.getItem('medico')) router.push('/login')
  }, [router])
  return <Suspense fallback={null}><Conteudo /></Suspense>
}
