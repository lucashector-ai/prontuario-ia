'use client'
import { useEffect } from 'react'
import { TelaAzul, TituloAzul, ColunaAzul, AcaoAzul, LinkAzul } from '@/components/azul'
import { log } from '@/lib/logger'

/** Algo quebrou ao desenhar a página. O que já foi salvo continua salvo. */
export default function Erro({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { log.error('[tela]', error?.message, error?.digest) }, [error])
  return (
    <TelaAzul style={{ position: 'fixed', inset: 0, zIndex: 400, overflowY: 'auto' }} rodape={error?.digest ? <span>Código para o suporte: {error.digest}</span> : undefined}>
      <TituloAzul largura="7em" apoio="O que você já salvou continua salvo.">Algo deu errado nesta tela</TituloAzul>
      <ColunaAzul>
        <AcaoAzul tom="branca" larga seta onClick={reset}>Tentar de novo</AcaoAzul>
        <LinkAzul href="/dashboard">Voltar ao início</LinkAzul>
      </ColunaAzul>
    </TelaAzul>
  )
}
