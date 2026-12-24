'use client'
/** Coluna da ficha ao lado do prontuário: o que o médico precisa ver sem procurar. Alergia sempre com texto. */
import { useState } from 'react'
import { TriangleAlert } from '@/components/icones'
import { Card, Modal } from '@/components/ui'
import { abrirFicha } from '@/lib/atendimento/cliente'
import type { ConsultaAnterior, PessoaDaConsulta } from './pessoa'

const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
const assunto = (c: ConsultaAnterior) => {
  const h = Array.isArray(c.hipoteses) ? c.hipoteses[0] : null, cid = Array.isArray(c.cids) ? c.cids[0] : null
  return c.diagnostico_principal || h?.nome || h?.descricao || (typeof h === 'string' ? h : null) || cid?.descricao || cid?.codigo || 'Consulta'
}

export function FichaDaConsulta({ pessoa, anteriores, preConsulta, ignorar, children }: {
  pessoa: PessoaDaConsulta; anteriores: ConsultaAnterior[]
  preConsulta?: string | null     // o que o paciente contou antes, pelo WhatsApp
  ignorar?: string | null         // a própria consulta aberta
  children?: React.ReactNode
}) {
  const [aberta, setAberta] = useState<ConsultaAnterior | null>(null)
  const ultimas = anteriores.filter(c => c.id !== ignorar).slice(0, 3)
  const bloco = (titulo: string, itens: string[]) => itens.length > 0 && <section><h3>{titulo}</h3>{itens.map((t, i) => <div key={i}>{t}</div>)}</section>
  return (
    <aside aria-label="Ficha do paciente" className="fc">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <Card padding="4px 16px">
        <section>
          <h3>Alergias</h3>
          {pessoa.alergias.length ? <div className="fc-alergia"><TriangleAlert size={17} aria-hidden />{pessoa.alergias.join(', ')}</div> : <div style={{ color: 'var(--texto-3)' }}>{pessoa.ficha === 'falhou' ? 'A ficha não abriu. Pergunte ao paciente.' : pessoa.ficha ? 'Abrindo a ficha…' : 'Nenhuma registrada'}</div>}
        </section>
        {pessoa.motivo && bloco('Motivo de hoje', [pessoa.motivo])}
        {children}
        {preConsulta && <section><h3>O que contou antes, pelo WhatsApp</h3><div style={{ whiteSpace: 'pre-wrap', maxHeight: 160, overflowY: 'auto' }}>{preConsulta}</div></section>}
        {bloco('Problemas ativos', pessoa.problemas)}
        {bloco('Em uso', pessoa.emUso)}
        <section>
          <h3>{ultimas.length ? 'Últimas consultas' : 'Consultas'}</h3>
          {!ultimas.length && !pessoa.ficha && <div>{pessoa.semHistorico ? 'As consultas anteriores não carregaram' : 'Nenhuma consulta anterior'}</div>}
          {ultimas.map(c => (
            <button key={c.id} type="button" className="fc-consulta" onClick={() => setAberta(c)}>
              {dia(c.criado_em)}<span>{assunto(c)}</span>
            </button>
          ))}
          <button type="button" className="fc-link" onClick={() => abrirFicha(pessoa.id)}>Ver ficha completa</button>
        </section>
      </Card>
      {aberta && (
        <Modal titulo={'Consulta de ' + dia(aberta.criado_em)} onClose={() => setAberta(null)} largura={540}>
          <div className="fc">
            {([['Avaliação', aberta.avaliacao], ['Conduta', aberta.plano]] as const).map(([t, v]) => v && <section key={t}><h3>{t}</h3><div style={{ whiteSpace: 'pre-wrap' }}>{v}</div></section>)}
            {!aberta.avaliacao && !aberta.plano && <p style={{ margin: 0, color: 'var(--texto-3)' }}>Sem avaliação nem conduta registradas.</p>}
          </div>
        </Modal>
      )}
    </aside>
  )
}

const CSS = `
.fc { min-width: 0; font-size: 13.5px; line-height: 1.5; color: var(--texto); }
.fc section { padding: 14px 0; border-bottom: 1px solid var(--linha); overflow-wrap: anywhere; }
.fc section:last-child { border-bottom: 0; }
.fc h3 { margin: 0 0 4px; font-size: 13px; font-weight: 400; color: var(--texto-3); }
.fc-alergia { display: flex; gap: 8px; font-weight: 500; color: var(--erro); } .fc-alergia svg { flex: none; margin-top: 2px; }
.fc-consulta { display: block; width: calc(100% + 16px); margin: 0 -8px; padding: 6px 8px; border: 0; border-radius: 8px; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; }
.fc-consulta:hover { background: var(--apagado); } .fc-consulta span { display: block; font-size: 13px; color: var(--texto-3); }
.fc-link { margin-top: 6px; padding: 4px 0; border: 0; background: none; font: inherit; font-weight: 500; color: var(--azul-texto); cursor: pointer; }
.fc-link:hover { text-decoration: underline; text-underline-offset: 3px; }
@media (max-width: 760px) { .fc-link, .fc-consulta { min-height: 44px; } }
`
