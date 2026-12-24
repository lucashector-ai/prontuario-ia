'use client'
/** Saídas e retornos: o que o médico pediu na saída (retorno, exames, recados) e atalhos para os retornos. */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, DoorOpen } from '@/components/icones'
import { usePageHeader } from '@/components/shell/header-context'
import { Button, Card, EmptyState } from '@/components/ui'
import { useFila } from '@/lib/atendimento/useFila'
import { avisarFila } from '@/lib/atendimento/cliente'
import { SaindoDoConsultorio, linha } from '@/components/atendimento/blocos'
import { ehDemo } from '@/lib/demo'

const ATALHOS = [
  { href: '/retornos', t: 'Retornos', d: 'Quem está com o retorno vencendo ou não volta há muito tempo' },
  { href: '/configuracoes/agenda-publica', t: 'Pedidos da agenda online', d: 'Horários pedidos pelo paciente na sua página de agendamento' },
]

export default function SaidasPage() {
  usePageHeader('Saídas e retornos', 'O que o médico pediu para resolver antes de o paciente ir embora')
  const { fila, carregando, erro, recarregar } = useFila(null)
  const [demo, setDemo] = useState('')
  useEffect(() => setDemo(ehDemo() ? '?demo=1' : ''), [])
  const saidas = fila?.saidas || []
  return (
    <div className="c360-pagina atd-pagina">
      {carregando && !fila ? <span className="c360-skel" style={{ height: 140, borderRadius: 16 }} />
        : erro && !fila ? <Card><EmptyState icon={DoorOpen} titulo="As saídas não carregaram" descricao="Confira a internet e tente de novo." acao={<Button variant="secondary" onClick={recarregar}>Tentar de novo</Button>} /></Card>
        : saidas.length ? <SaindoDoConsultorio saidas={saidas} onMudou={() => { avisarFila(); recarregar() }} />
        : <Card><EmptyState icon={DoorOpen} titulo="Nenhuma saída para resolver" descricao="Quando o médico finalizar uma consulta pedindo retorno, exames ou um recado, aparece aqui na hora." /></Card>}
      <Card padding={0} style={{ overflow: 'hidden' }}>
        {ATALHOS.map((x, i) => (
          <Link key={x.href} href={x.href + demo} className="saidas-atalho" style={{ ...linha, ...(i ? {} : { borderTop: 'none' }), padding: '13px 20px', textDecoration: 'none' }}>
            <span style={{ flex: 1, minWidth: 0 }}><span className="atd-nome" style={{ display: 'block' }}>{x.t}</span><span className="atd-apoio">{x.d}</span></span>
            <ChevronRight size={16} color="var(--texto-3)" aria-hidden />
          </Link>
        ))}
      </Card>
      <style dangerouslySetInnerHTML={{ __html: '.saidas-atalho:hover { background: var(--passar); } .saidas-atalho:focus-visible { outline-offset: -3px; border-radius: 14px; }' }} />
    </div>
  )
}
