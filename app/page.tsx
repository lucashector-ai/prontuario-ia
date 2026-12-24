import type { Metadata } from 'next'
import { Site } from '@/components/site/Site'

const descricao = 'Agenda, recepção, prontuário com IA, receita, teleconsulta e convênios em um só sistema para a sua clínica. Comece grátis, sem cartão.'

export const metadata: Metadata = {
  title: 'Clinical 360, sistema para clínicas com prontuário por IA',
  description: descricao,
  openGraph: { title: 'A consulta termina com o prontuário pronto', description: descricao, locale: 'pt_BR', type: 'website', siteName: 'Clinical 360' },
}

export default function Pagina() {
  return <Site />
}
