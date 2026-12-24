import { TelaAzul, TituloAzul, ColunaAzul, AcaoAzul } from '@/components/azul'

export default function NotFound() {
  return (
    <TelaAzul style={{ position: 'fixed', inset: 0, zIndex: 400, overflowY: 'auto' }}>
      <TituloAzul destaque largura="7em" apoio="O endereço pode estar errado ou a página mudou de lugar.">Não achamos esta página</TituloAzul>
      <ColunaAzul><AcaoAzul tom="branca" larga seta href="/dashboard">Voltar ao início</AcaoAzul></ColunaAzul>
    </TelaAzul>
  )
}
