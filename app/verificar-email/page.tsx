'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { TelaAzul, TituloAzul, ColunaAzul, AcaoAzul } from '@/components/azul'
import { guardarToken } from '@/lib/sessao'
import { destinoInicial } from '@/lib/destino'

function VerificarContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [status, setStatus] = useState<'carregando' | 'ok' | 'erro'>('carregando')
  const [mensagem, setMensagem] = useState('')

  useEffect(() => {
    const token = searchParams?.get('token')
    const tipo = searchParams?.get('tipo') || 'medico'

    if (!token) {
      setStatus('erro')
      setMensagem('Link incompleto. Abra de novo o link do email.')
      return
    }

    fetch('/api/verificar-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, tipo }),
    })
      .then(r => r.json())
      .then(data => {
        if (!data.ok) {
          setStatus('erro')
          setMensagem(data.error || 'Não foi possível verificar o email')
          return
        }

        // Auto-login: grava localStorage
        guardarToken(data.token)
        if (data.tipo_conta === 'clinica') {
          localStorage.setItem('clinica_admin', JSON.stringify(data.admin))
          localStorage.setItem('clinica', JSON.stringify(data.clinica))
          localStorage.removeItem('medico')
        } else {
          localStorage.setItem('medico', JSON.stringify(data.medico))
          if (data.clinica) localStorage.setItem('clinica', JSON.stringify(data.clinica))
          localStorage.removeItem('clinica_admin')
        }

        setStatus('ok')
        setMensagem('Abrindo o sistema.')

        setTimeout(() => router.push(destinoInicial(data.tipo_conta === 'clinica' ? 'clinica' : 'medico', data.tipo_conta === 'clinica' ? data.admin : data.medico)), 1200)
      })
      .catch(() => {
        setStatus('erro')
        setMensagem('Sem conexão com a internet. Confira e tente de novo.')
      })
  }, [searchParams, router])

  return (
    <TelaAzul>
      <div aria-live="polite" style={{ display: 'contents' }}>
        <TituloAzul key={status} largura="7em" apoio={status === 'carregando' ? 'Só um instante.' : mensagem}>
          {status === 'ok' ? 'E-mail confirmado' : status === 'erro' ? 'Não foi possível confirmar' : 'Confirmando o seu e-mail'}
        </TituloAzul>
      </div>
      <ColunaAzul>{status === 'erro' && <AcaoAzul tom="branca" larga seta href="/login">Ir para o login</AcaoAzul>}</ColunaAzul>
    </TelaAzul>
  )
}

export default function VerificarEmailPage() {
  return <Suspense fallback={<div className="az" />}><VerificarContent /></Suspense>
}
