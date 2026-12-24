'use client'
/** Abre a receita da Memed para um paciente. O módulo em si (script, avisos, envio) está em lib/memed/modulo. */
import { useEffect, useRef, useState } from 'react'
import { notificar } from '@/components/ui/dialogos'
import type { ItemReceita } from '@/lib/consulta/ditos'
import { tokens } from '@/lib/design-tokens'
import { log } from '@/lib/logger'
import { abrirMemed, ErroMemed, faltaNoCadastro, fecharMemed, type PacienteMemed } from '@/lib/memed/modulo'

const NAO_ABRIU = 'Não foi possível abrir a receita Memed agora. Tente de novo em instantes. Se continuar, fale com o suporte.'

interface Props {
  medicoId: string
  paciente: PacienteMemed
  /** Remédios ditos na consulta: entram como rascunho e o médico confere na Memed. */
  itens?: ItemReceita[]
  onClose?: () => void
  /** Pode ser chamado mais de uma vez: o médico corrige e emite de novo sem fechar. */
  onPrescricaoGerada?: (dados: any) => void
}

export function MemedPrescricao({ medicoId, paciente, itens, onClose, onPrescricaoGerada }: Props) {
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'erro'>('carregando')
  const [erro, setErro] = useState('')
  const fechar = useRef(onClose); fechar.current = onClose

  useEffect(() => {
    let saiu = false
    ;(async () => {
      try {
        const r = await fetch('/api/memed/prescritor', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ medico_id: medicoId }) })
        const d = await r.json().catch(() => null)
        if (saiu) return
        if (!r.ok || !d?.token) throw new ErroMemed(d?.error || NAO_ABRIU)
        const sobrou = await abrirMemed({ medicoId, token: d.token, paciente, itens, desistiu: () => saiu, aoGerar: onPrescricaoGerada, aoFechar: () => fechar.current?.(),
          aoIrComoTexto: nomes => notificar(`A Memed não aceitou o item escolhido para ${nomes.join(', ')}, que entrou como texto. Para sair no tipo certo de receita, troque por um item da busca de lá.`, 'info') })
        if (saiu) return
        setEstado('pronto')
        if (sobrou) notificar('A Memed ainda tem os remédios da versão anterior do texto. Tire os que você mudou antes de emitir.', 'info')
        const falta = faltaNoCadastro(paciente)
        if (falta.length) notificar(`Falta ${falta.join(' e ')} no cadastro. A receita digital precisa disso para ser emitida.`, 'info')
      } catch (e) {
        if (saiu) return
        log.error('[Memed] não abriu:', e)
        setErro(e instanceof ErroMemed ? e.message : NAO_ABRIU); setEstado('erro')
      }
    })()
    return () => { saiu = true; fecharMemed() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [medicoId, paciente.id])

  // Loading
  if (estado === 'carregando') {
    return (
      <div style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 100,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16,
      }}>
        <div style={{ width: 40, height: 40, borderRadius: '50%', border: '3px solid rgba(255,255,255,0.2)', borderTopColor: 'white', animation: 'spin 0.8s linear infinite' }}/>
        <p style={{ color: 'white', fontSize: 14, fontWeight: 600, margin: 0 }}>Carregando Memed...</p>
        <style dangerouslySetInnerHTML={{ __html: `@keyframes spin { to { transform: rotate(360deg); } }` }} />
      </div>
    )
  }

  if (estado === 'erro') {
    return (
      <div onClick={onClose} style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 100,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
      }}>
        <div onClick={e => e.stopPropagation()} style={{
          background: 'white', boxShadow: tokens.shadow.lg, borderRadius: 12, padding: 24,
          maxWidth: 420, width: '100%',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: '50%', background: tokens.status.dangerBg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={tokens.status.danger} strokeWidth="2">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </div>
            <h3 style={{ fontSize: 15, fontWeight: 600, color: tokens.text.primary, margin: 0 }}>Não foi possível abrir a Memed</h3>
          </div>
          <p style={{ fontSize: 13, color: tokens.text.secondary, margin: '0 0 16px', lineHeight: 1.5 }}>{erro}</p>
          <button onClick={onClose} style={{
            padding: '9px 18px', borderRadius: 8, border: 'none',
            background: tokens.brand.primary, color: 'white', fontSize: 13, fontWeight: 600,
            cursor: 'pointer',
          }}>Fechar</button>
        </div>
      </div>
    )
  }

  // Quando estado === 'pronto', a interface Memed aparece sobre a página automaticamente
  // Renderizamos só um overlay opcional com botão de fechar
  return (
    <div style={{
      position: 'fixed', top: 12, right: 12, zIndex: 101,
    }}>
      {onClose && (
        <button onClick={onClose} style={{
          padding: '8px 14px', borderRadius: 8, border: 'none',
          background: 'white', color: tokens.text.strong, fontSize: 13, fontWeight: 600,
          cursor: 'pointer', boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
          Fechar Memed
        </button>
      )}
    </div>
  )
}
