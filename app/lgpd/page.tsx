'use client'
import { PaginaConfig } from '@/components/configuracoes/base'
import { Lgpd } from '@/components/minha-clinica/Lgpd'
import { usePageHeader } from '@/components/shell/header-context'

/** Mesma tela de Clínica > Privacidade e LGPD, para quem chega pela busca ou por um link. */
export default function LGPD() {
  usePageHeader('Privacidade e LGPD')
  return <PaginaConfig><Lgpd /></PaginaConfig>
}
