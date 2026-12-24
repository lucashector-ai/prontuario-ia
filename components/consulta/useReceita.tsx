'use client'
/** Receita digital (Memed) da consulta, com ou sem paciente cadastrado. */
import { useState } from 'react'
import { MemedPrescricao } from '@/components/MemedPrescricao'
import { ModalDadosPacienteAvulso } from '@/components/ModalDadosPacienteAvulso'
import { EscolherNaMemed } from '@/components/consulta/EscolherNaMemed'
import { notificar } from '@/components/ui/dialogos'
import { faltaEmitir, itensDaReceita, type ItemReceita } from '@/lib/consulta/ditos'
import { avisoDemo, ehDemo } from '@/lib/demo'
import { log } from '@/lib/logger'

export function useReceita({ medico, medicoId, paciente }: { medico: any; medicoId?: string | null; paciente: any | null }) {
  const [avulso, setAvulso] = useState<any>(null)
  const [aberto, setAberto] = useState<'dados' | 'catalogo' | 'memed' | null>(null)
  const [escolhidos, setEscolhidos] = useState<{ chave: string; itens: ItemReceita[] } | null>(null)   // já escolhidos no catálogo
  const [texto, setTexto] = useState('')         // remédios ditos na consulta, já conferidos pelo médico
  const [saiu, setSaiu] = useState<{ de?: string; itens: ItemReceita[] }>({ itens: [] })   // o que já saiu em receita, e de quem: reabrir não leva de novo
  const quem = medicoId || medico?.id
  // Sem cadastro, o id muda cada vez que os dados são confirmados: vale o CPF (ou o nome)
  const pessoa: string | undefined = paciente?.id || (avulso ? 'avulso-' + (String(avulso.cpf || '').replace(/\D/g, '') || avulso.nome) : undefined)
  const emitidos = saiu.de === pessoa ? saiu.itens : []
  const itens = faltaEmitir(texto, emitidos), chave = JSON.stringify([pessoa, itens])
  // Sem remédio dito, ou já escolhidos e nada mudou: direto para a Memed
  const etapa = aberto === 'catalogo' && (!itens.length || escolhidos?.chave === chave) ? 'memed' : aberto
  const modais = <>
    {etapa === 'dados' && (
      <ModalDadosPacienteAvulso onFechar={() => setAberto(null)} onConfirmar={d => { setAvulso({ id: 'avulso-' + Date.now(), ...d, telefone: null, email: null, endereco: null }); setAberto('catalogo') }} />
    )}
    {etapa === 'catalogo' && quem && (
      <EscolherNaMemed key={chave} medicoId={quem} itens={itens} antes={escolhidos?.itens} onFechar={() => setAberto(null)} onPronto={l => { setEscolhidos({ chave, itens: l }); setAberto('memed') }} />
    )}
    {etapa === 'memed' && quem && (paciente || avulso) && (
      <MemedPrescricao medicoId={quem} onClose={() => setAberto(null)} itens={escolhidos?.chave === chave ? escolhidos.itens : itens}
        paciente={paciente ? { id: paciente.id, nome: paciente.nome, cpf: paciente.cpf, data_nascimento: paciente.data_nascimento, sexo: paciente.sexo, telefone: paciente.telefone, email: paciente.email, endereco: paciente.endereco, cidade: paciente.cidade } : avulso}
        onPrescricaoGerada={dados => {
          setSaiu(s => ({ de: pessoa, itens: [...(s.de === pessoa ? s.itens : []), ...itensDaReceita(texto)] }))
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
  /** `remedios`: o texto da aba Receita. Sem ele, a Memed abre vazia. */
  const receitar = (remedios?: string | null) => {
    if (ehDemo()) { avisoDemo('Demonstração: a receita Memed abre só na conta real.'); return }
    setTexto(remedios || ''); setAberto(paciente ? 'catalogo' : 'dados')
  }
  return { receitar, modais, avulso, limpar: () => { setAvulso(null); setAberto(null); setTexto(''); setSaiu({ itens: [] }); setEscolhidos(null) } }
}
