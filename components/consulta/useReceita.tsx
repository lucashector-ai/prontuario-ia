'use client'
/** Receita digital (Memed) da consulta, com ou sem paciente cadastrado. */
import { useState } from 'react'
import { MemedPrescricao } from '@/components/MemedPrescricao'
import { ModalDadosPacienteAvulso } from '@/components/ModalDadosPacienteAvulso'
import { notificar } from '@/components/ui/dialogos'
import { avisoDemo, ehDemo } from '@/lib/demo'
import { log } from '@/lib/logger'

export function useReceita({ medico, medicoId, paciente }: { medico: any; medicoId?: string | null; paciente: any | null }) {
  const [avulso, setAvulso] = useState<any>(null)
  const [aberto, setAberto] = useState<'dados' | 'memed' | null>(null)
  const quem = medicoId || medico?.id
  const modais = <>
    {aberto === 'dados' && (
      <ModalDadosPacienteAvulso onFechar={() => setAberto(null)} onConfirmar={d => { setAvulso({ id: 'avulso-' + Date.now(), ...d, telefone: null, email: null, endereco: null }); setAberto('memed') }} />
    )}
    {aberto === 'memed' && quem && (paciente || avulso) && (
      <MemedPrescricao medicoId={quem} onClose={() => setAberto(null)}
        paciente={paciente ? { id: paciente.id, nome: paciente.nome, cpf: paciente.cpf, data_nascimento: paciente.data_nascimento, sexo: paciente.sexo, telefone: paciente.telefone, email: paciente.email, endereco: paciente.endereco } : avulso}
        onPrescricaoGerada={dados => {
          setAberto(null)
          if (ehDemo()) { avisoDemo(); return }
          if (!paciente?.id) { notificar('Receita feita. Como o paciente não tem cadastro, ela fica guardada só na Memed.', 'info'); return }
          // Guarda a receita no banco (exigência da Memed)
          fetch('/api/prescricoes', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ paciente_id: paciente.id, medico_id: quem, clinica_id: medico?.clinica_id || null, dados_memed: dados }),
          }).then(r => { if (!r.ok) throw new Error('prescricoes ' + r.status) })
            .catch(e => { log.error('Erro ao salvar prescricao:', e); notificar('A receita foi feita na Memed, mas não ficou guardada na ficha.', 'erro') })
        }} />
    )}
  </>
  return { receitar: () => setAberto(paciente ? 'memed' : 'dados'), modais, avulso, limpar: () => { setAvulso(null); setAberto(null) } }
}
