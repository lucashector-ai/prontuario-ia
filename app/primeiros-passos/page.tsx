'use client'
/** Resumo do que falta para a clínica estar pronta. Aberto pelo Início enquanto faltar algum passo. */
import { UsersTwo, Building2, ConciergeBell, MessageCircle, Sparkles, Users, Mic } from '@/components/icones'
import { AvisoAzul, TelaAzul, TituloAzul, ColunaAzul, LinkAzul, OpcaoAzul, ProgressoAzul } from '@/components/azul'
import { usePrimeirosPassos } from '@/components/shell/usePrimeirosPassos'
import { comDemo } from '@/lib/demo'

const ICONES: Record<string, any> = { clinica: Building2, equipe: UsersTwo, salas: ConciergeBell, whatsapp: MessageCircle, sofia: Sparkles, importar: Users, consulta: Mic }

export default function PrimeirosPassos() {
  const passos = usePrimeirosPassos()
  const feitos = passos?.filter(p => p.feito).length || 0
  const proximo = passos?.find(p => !p.feito)
  return (
    <TelaAzul direita={<LinkAzul forte href="/dashboard">{proximo ? 'Fazer depois' : 'Ir para o início'}</LinkAzul>}>
      <TituloAzul largura="7em" extra={passos && passos.length > 0 && <div style={{ marginTop: 32 }}><ProgressoAzul feitos={feitos} total={passos.length} rotulo={`${feitos} de ${passos.length} prontos`} /></div>}>
        {passos?.length && !proximo ? 'A clínica está pronta para atender' : 'Deixe a clínica pronta para atender'}
      </TituloAzul>
      <ColunaAzul larga>
        {passos?.map(p => <OpcaoAzul key={p.id} icone={ICONES[p.id]} titulo={p.titulo} apoio={p.apoio} feito={p.feito} principal={p === proximo} href={comDemo(p.href)} />)}
        {passos?.length === 0 && <AvisoAzul>Não foi possível conferir o que falta. Confira a internet e abra esta página de novo.</AvisoAzul>}
        {!passos && <p role="status">Conferindo o que já está pronto…</p>}
      </ColunaAzul>
    </TelaAzul>
  )
}
