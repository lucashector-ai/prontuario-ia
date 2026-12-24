'use client'
import { usePageHeader } from '@/components/shell/header-context'
import { PaginaConfig } from '@/components/configuracoes/base'
import { TabelaPlanos } from '@/components/planos/TabelaPlanos'
import { CartaoSaldo } from '@/components/planos/SaldoCreditos'

export default function PlanosPage() {
  usePageHeader('Plano e créditos')
  return <PaginaConfig><CartaoSaldo /><TabelaPlanos /></PaginaConfig>
}
