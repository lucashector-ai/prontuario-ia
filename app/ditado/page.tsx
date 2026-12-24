'use client'
/** Ditado: falar (em tela cheia azul) ou escrever, e a IA organiza o texto. Nada é gravado em consultas. */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Copy, Mic, RotateCcw } from '@/components/icones'
import { AcoesDoCabecalho, Button, Card, IconButton, Tabs, Textarea } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { usePageHeader } from '@/components/shell/header-context'
import { ProntuarioCard } from '@/components/ProntuarioCard'
import { ConsultaAzul } from '@/components/consulta/TelasAzuis'
import { PARTES, temConteudo, useConsulta } from '@/components/consulta/useConsulta'
import { comDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'

const copiar = (texto: string, aviso: string) => navigator.clipboard.writeText(texto).then(() => notificar(aviso))
  .catch(() => notificar('O navegador não deixou copiar. Selecione o texto e copie.', 'erro'))

export default function Ditado() {
  usePageHeader('Ditado', 'Fale à vontade, a IA organiza o texto')
  const router = useRouter()
  const [medico, setMedico] = useState<any>(null)
  const [aba, setAba] = useState('organizado')
  const [texto, setTexto] = useState('')
  const c = useConsulta({ medicoId: medico?.id, salvar: false })

  useEffect(() => {
    if (ehDemo()) { setMedico(MEDICO_DEMO); return }
    const m = localStorage.getItem('clinica_admin') || localStorage.getItem('medico')
    if (!m) { router.push('/login'); return }
    setMedico(JSON.parse(m))
  }, [router])

  const pronto = c.estado === 'pronto' && !!c.prontuario
  const falado = c.transcricao.trim()
  const partes = () => c.prontuario!.secoes?.length ? c.prontuario!.secoes.map(s => [s.titulo, s.conteudo] as const) : PARTES.map(p => [p.titulo, c.prontuario![p.campo] || ''] as const)
  const organizado = () => [
    ...partes().filter(([, v]) => temConteudo(v)).flatMap(([t, v]) => [t, v, '']),
    ...(c.prontuario!.cids?.length ? ['CID', ...c.prontuario!.cids.map(x => `${x.codigo} ${x.descricao}`)] : []),
  ].join('\n').trim()

  const descartar = async () => {
    if (c.escuta.ouvindo && c.segundos > 3 && !(await confirmar({ titulo: 'Descartar este ditado?', mensagem: 'O que foi gravado até agora será perdido.', confirmar: 'Descartar', cancelar: 'Continuar', perigo: true }))) return
    c.desistir()
  }
  const novo = async () => {
    if (!(await confirmar({ titulo: 'Começar outro ditado?', mensagem: 'O texto desta tela será apagado. Copie antes, se ainda precisar dele.', confirmar: 'Começar outro', cancelar: 'Voltar' }))) return
    c.recomecar(); setTexto(''); setAba('organizado')
  }
  if (!medico) return <div className="c360-pagina" aria-busy="true"><div className="c360-skel" style={{ height: 320, borderRadius: 16 }} /></div>

  return (
    <div className="c360-pagina dt">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <AcoesDoCabecalho>
        {pronto && <>
          <Button variant="secondary" icon={RotateCcw} onClick={novo}>Novo ditado</Button>
          <Button icon={Copy} onClick={() => aba === 'falado' ? copiar(falado, 'Texto copiado') : copiar(organizado(), 'Texto organizado copiado')}>Copiar texto</Button>
        </>}
      </AcoesDoCabecalho>

      <div className="dt-col">
        {!pronto && (
          <Card padding={24}>
            <div className="dt-falar">
              <button type="button" className="dt-mic" onClick={c.iniciar} aria-label="Começar a ditar"><Mic size={24} aria-hidden /></button>
              <div><b>Toque para ditar</b><span>Fale do seu jeito, sem se preocupar com a ordem. O texto aparece organizado quando você encerrar.</span></div>
            </div>
          </Card>
        )}
        {c.estado === 'erro' && (
          <Card padding={24}>
            <h2>O texto não foi organizado</h2>
            <p className="dt-apoio" role="alert">{c.erroMsg}</p>
            {falado && <>
              <p className="dt-apoio">O que você ditou está guardado aqui.</p>
              <p className="dt-falado">{falado}</p>
              <div className="dt-acoes"><Button variant="secondary" onClick={() => c.gerar(falado, c.gravada)}>Tentar de novo</Button><Button variant="ghost" icon={Copy} onClick={() => copiar(falado, 'Texto copiado')}>Copiar assim mesmo</Button></div>
            </>}
          </Card>
        )}
        {c.estado === 'inicio' && (
          <Card padding={24}>
            <h2>Ou escreva</h2>
            <Textarea aria-label="Relato da consulta" value={texto} onChange={e => setTexto(e.target.value)} rows={8} placeholder="Escreva ou cole o relato. A IA separa a queixa, o exame, a avaliação e a conduta." style={{ marginTop: 12, fontSize: 14, lineHeight: 1.6 }} />
            <div className="dt-acoes"><Button variant="secondary" onClick={() => c.gerar(texto.trim())} disabled={texto.trim().length < 20}>Organizar o texto</Button>
              {texto.trim().length > 0 && texto.trim().length < 20 && <span className="dt-apoio" style={{ margin: 0 }}>Escreva pelo menos uma frase.</span>}</div>
          </Card>
        )}
        {pronto && c.prontuario && (
          <Card padding={0}>
            <div className="dt-abas">
              <Tabs style={{ marginBottom: 0 }} ativa={aba} onChange={setAba} tabs={[{ id: 'organizado', label: 'Organizado' }, { id: 'falado', label: c.gravada ? 'Como falei' : 'Como escrevi' }]} />
              <span>{falado.split(/\s+/).filter(Boolean).length} palavras</span>
            </div>
            <div className="dt-miolo">
              {aba === 'organizado'
                ? <ProntuarioCard prontuario={c.prontuario} onEditar={c.editar} onEditarSecao={c.editarSecao} acao={(t, v) => <IconButton icon={Copy} size={26} aria-label={`Copiar ${t}`} title={`Copiar ${t}`} onClick={() => copiar(v, `${t}: copiado`)} />} />
                : <p className="dt-falado">{falado}</p>}
            </div>
          </Card>
        )}
      </div>

      <div className="dt-col">
        <Card titulo="Dicionário da IA">
          <p className="dt-apoio" style={{ margin: '0 0 10px' }}>Ensine nomes de remédios, exames e termos que você usa, para a IA escrever do jeito certo.</p>
          <Link className="dt-link" href={comDemo('/dicionario')}>Abrir o dicionário<ArrowRight size={15} aria-hidden /></Link>
        </Card>
        <Card titulo="Vai para a ficha de alguém?">
          <p className="dt-apoio" style={{ margin: '0 0 10px' }}>O ditado não fica salvo. Para guardar o prontuário de um paciente, use a consulta.</p>
          <Link className="dt-link" href={comDemo('/nova-consulta')}>Nova consulta<ArrowRight size={15} aria-hidden /></Link>
        </Card>
      </div>

      <ConsultaAzul ditado momento={c.estado === 'ouvindo' ? 'ouvindo' : c.estado === 'escrevendo' ? 'escrevendo' : null} c={c} onFechar={() => {}} onDesistir={descartar} />
    </div>
  )
}

const CSS = `
.dt { display: grid; grid-template-columns: minmax(0,1fr) 312px; gap: 16px; align-items: start; }
.dt-col { display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; min-width: 0; }
.dt h2 { margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -.01em; }
.dt-falar { display: flex; align-items: center; gap: 18px; } .dt-falar > div { min-width: 0; line-height: 1.5; } .dt-falar b { display: block; font-size: 17px; font-weight: 600; letter-spacing: -.01em; } .dt-falar span { font-size: 14px; color: var(--texto-2); }
.dt-mic { flex: none; width: 56px; height: 56px; display: grid; place-items: center; border: 0; border-radius: 50%; background: var(--azul); color: #fff; cursor: pointer; transition: filter .2s; } .dt-mic:hover { filter: brightness(.93); }
.dt-apoio { margin: 8px 0 0; font-size: 13.5px; line-height: 1.55; color: var(--texto-2); }
.dt-acoes { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-top: 14px; }
.dt-abas { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding: 12px 24px 0 12px; } .dt-abas > span { font-size: 13px; color: var(--texto-3); font-variant-numeric: tabular-nums; }
.dt-miolo { padding: 0 24px 8px; }
.dt-falado { margin: 16px 0; font-size: 14.5px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.dt-link { display: inline-flex; align-items: center; gap: 6px; font-size: 13.5px; font-weight: 500; color: var(--azul-texto); } .dt-link:hover { text-decoration: underline; text-underline-offset: 3px; }
@media (max-width: 900px) { .dt { grid-template-columns: minmax(0,1fr); } }
@media (max-width: 640px) { .dt-miolo { padding-inline: 16px; } .dt-link { min-height: 40px; } }
`
