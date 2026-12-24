'use client'
import React, { useState } from 'react'
import { Download, Undo2, ChevronDown, ChevronRight } from '@/components/icones'
import { Button, IconButton, Modal, Field, Input } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { ConvenioBadge } from '@/components/ConvenioBadge'
import type { Guia, Lote } from '@/lib/tiss/tipos'
import type { Faturamento } from './useFaturamento'
import { brl, dataBR, competenciaBR, StatusLoteBadge, StatusGuiaBadge, AvisoEnvio, PassosFluxo, CartaoLista, EsqueletoLista, AcaoLinha, RodapeLista } from './comum'

const COLS = '30px 40px minmax(0,1.2fr) minmax(0,.8fr) 48px 96px 106px 174px'
const guias = (n: number) => `${n} guia${n === 1 ? '' : 's'}`

export function AbaLotes({ fat, abas, abrirGuia, irPara }: { fat: Faturamento; abas: React.ReactNode; abrirGuia: (g: Guia) => void; irPara: (aba: string) => void }) {
  const [aberto, setAberto] = useState<string | null>(null)
  const [envio, setEnvio] = useState<{ lote: Lote; modo: 'enviar' | 'protocolo' } | null>(null)
  const [protocolo, setProtocolo] = useState('')
  const [ocupado, setOcupado] = useState<string | null>(null)

  async function exportar(l: Lote) {
    setOcupado(l.id)
    const r = await fat.exportarXml(l)
    setOcupado(null)
    if (!r.ok) notificar(r.mensagem || 'Não foi possível baixar o XML. Confira as guias do lote e tente de novo.', 'erro')
  }
  async function desfazer(l: Lote) {
    if (!(await confirmar({ titulo: `Desfazer o lote ${l.numero_lote}?`, mensagem: 'As guias voltam para "Pronta" e podem ser editadas.', confirmar: 'Desfazer lote', perigo: true }))) return
    fat.desfazerLote(l)
  }
  async function confirmarEnvio() {
    if (!envio) return
    if (envio.modo === 'protocolo') { await fat.salvarProtocolo(envio.lote, protocolo.trim()); setEnvio(null); return }
    const r = await fat.marcarEnviado(envio.lote, protocolo.trim())
    if (!r.ok) { notificar(r.mensagem || 'Não foi possível concluir. Confira os dados e tente de novo.', 'erro'); return }
    setEnvio(null)
  }

  const temProntas = fat.guias.some(g => g.status === 'pronta')

  return (
    <>
      <CartaoLista abas={abas}>
        {fat.carregando ? <EsqueletoLista linhas={3} /> : !fat.lotes.length ? (
          <>
            <PassosFluxo atual={!fat.operadoras.length ? 1 : temProntas ? 3 : 2}
              acao={<Button onClick={() => irPara('guias')}>{temProntas ? 'Escolher guias prontas' : 'Ver guias'}</Button>} />
            <AvisoEnvio style={{ padding: '0 8px 12px' }} />
          </>
        ) : (
          <>
            <div className="fat-cab" style={{ gridTemplateColumns: COLS }}>
              <span /><span>Lote</span><span>Convênio</span><span>Tipo e mês</span><span className="fat-num">Guias</span><span className="fat-num">Valor</span><span>Situação</span><span />
            </div>
            {fat.lotes.map(l => {
              const op = fat.opMap[l.operadora_id]
              const gs = fat.guias.filter(g => g.lote_id === l.id)
              const exp = aberto === l.id
              const detalhes = [
                l.enviado_em && `Enviado em ${dataBR(l.enviado_em)}`,
                l.protocolo && `protocolo ${l.protocolo}`,
              ].filter(Boolean).join(', ')
              return (
                <React.Fragment key={l.id}>
                  <div className="fat-linha" style={{ gridTemplateColumns: COLS, minHeight: 56 }}>
                    <span className="fat-esconde-mobile"><IconButton icon={exp ? ChevronDown : ChevronRight} size={30} onClick={() => setAberto(exp ? null : l.id)} aria-expanded={exp} aria-label={`Ver guias do lote ${l.numero_lote}`} /></span>
                    <span className="forte"><span className="fat-rotulo" style={{ fontWeight: 400 }}>Lote</span>{l.numero_lote}</span>
                    <span>
                      <span className="fat-rotulo">Convênio</span><ConvenioBadge convenio={op?.nome} style={{ fontSize: 13.5 }} />
                      {detalhes && <small title={l.xml_hash ? `Código de conferência do XML: ${l.xml_hash}` : undefined}>{detalhes}</small>}
                    </span>
                    <span><span className="fat-rotulo">Tipo e mês</span>{l.tipo_guia === 'sp_sadt' ? 'SP/SADT' : 'Consulta'}, {competenciaBR(l.competencia)}</span>
                    <span className="fat-num"><span className="fat-rotulo">Guias</span>{l.quantidade_guias}</span>
                    <span className="fat-num forte"><span className="fat-rotulo" style={{ fontWeight: 400 }}>Valor</span>{brl(l.valor_total)}</span>
                    <span><span className="fat-rotulo">Situação</span><StatusLoteBadge status={l.status} /></span>
                    <span className="fat-acoes" style={{ alignItems: 'center' }}>
                      <span className="fat-so-celular"><AcaoLinha aria-expanded={exp} onClick={() => setAberto(exp ? null : l.id)}>{exp ? 'Fechar guias' : 'Ver guias'}</AcaoLinha></span>
                      {l.status === 'aberto'
                        ? <AcaoLinha onClick={() => { setProtocolo(l.protocolo || ''); setEnvio({ lote: l, modo: 'enviar' }) }}>Marcar enviado</AcaoLinha>
                        : <AcaoLinha onClick={() => { setProtocolo(l.protocolo || ''); setEnvio({ lote: l, modo: 'protocolo' }) }}>Protocolo</AcaoLinha>}
                      <span style={{ display: 'inline-flex', gap: 2 }}>
                        <IconButton icon={Download} size={32} disabled={ocupado === l.id} title="Baixar XML" aria-label={`Baixar XML do lote ${l.numero_lote}`} onClick={() => exportar(l)} />
                        {l.status === 'aberto' && <IconButton icon={Undo2} size={32} title="Desfazer lote" aria-label={`Desfazer lote ${l.numero_lote}`} onClick={() => desfazer(l)} />}
                      </span>
                    </span>
                  </div>
                  {exp && (
                    <div className="fat-dentro">
                      {gs.length === 0 && <p className="fat-vazio" style={{ padding: 16 }}>Nenhuma guia neste lote.</p>}
                      {gs.map(g => (
                        <div key={g.id} onClick={() => abrirGuia(g)} className="fat-linha clicavel" style={{ gridTemplateColumns: '40px minmax(0,1.6fr) 100px 96px 122px' }}>
                          <span><span className="fat-rotulo">Guia</span>{g.numero_guia_prestador}</span>
                          <span className="fat-largo" style={{ order: 0 }}><button type="button" className="fat-nome">{g.nome_beneficiario}</button></span>
                          <span><span className="fat-rotulo">Data</span>{dataBR(g.data_atendimento)}</span>
                          <span className="fat-num forte"><span className="fat-rotulo" style={{ fontWeight: 400 }}>Valor</span>{brl(g.valor_total)}</span>
                          <span><span className="fat-rotulo">Situação</span><StatusGuiaBadge status={g.status} /></span>
                        </div>
                      ))}
                    </div>
                  )}
                </React.Fragment>
              )
            })}
            <RodapeLista nome="lote" n={fat.lotes.length} total={fat.lotes.reduce((s, l) => s + (Number(l.valor_total) || 0), 0)} />
          </>
        )}
      </CartaoLista>
      {fat.lotes.length > 0 && <AvisoEnvio style={{ padding: '0 4px' }} />}

      {envio && (
        <Modal titulo={envio.modo === 'enviar' ? `Marcar lote ${envio.lote.numero_lote} como enviado` : 'Protocolo do lote'} onClose={() => setEnvio(null)}
          rodape={<>
            <Button variant="secondary" onClick={() => setEnvio(null)}>Cancelar</Button>
            <Button onClick={confirmarEnvio}>{envio.modo === 'enviar' ? 'Confirmar envio' : 'Salvar'}</Button>
          </>}>
          {envio.modo === 'enviar' && (
            <p style={{ fontSize: 13.5, color: 'var(--texto-2)', margin: '0 0 16px', lineHeight: 1.5 }}>
              Use depois de enviar o XML no portal da operadora ({fat.opMap[envio.lote.operadora_id]?.nome}). As guias passam para “Enviada” e entram em Recebimentos.
            </p>
          )}
          <Field label="Protocolo de recebimento" hint="Número que o portal da operadora devolve ao receber o lote (opcional)">
            <Input className="mono" value={protocolo} onChange={(e) => setProtocolo(e.target.value)} autoFocus />
          </Field>
          <p style={{ margin: '14px 0 0', fontSize: 13, color: 'var(--texto-3)' }}>{guias(envio.lote.quantidade_guias)}, {brl(envio.lote.valor_total)}</p>
        </Modal>
      )}
    </>
  )
}
