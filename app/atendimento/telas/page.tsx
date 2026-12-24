'use client'
/** TV e totem: abrir e copiar os links de cada sala de espera, e os recados que estão na TV. */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Copy, MonitorPlay, Tablet } from '@/components/icones'
import { usePageHeader } from '@/components/shell/header-context'
import { Button, Card, EmptyState, Input, Select } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { useFila } from '@/lib/atendimento/useFila'
import { avisarFila, carregarConfig, publicarRecado, retirarAviso, type Config } from '@/lib/atendimento/cliente'
import { cabecalho, linha, tituloCard } from '@/components/atendimento/blocos'
import { horaCurta } from '@/components/atendimento/partes'
import { comDemo } from '@/lib/demo'
import { perfilAtual } from '@/lib/atendimento/posto'

export default function TelasPage() {
  usePageHeader('TV e totem', 'Telas da sala de espera e recados')
  const [config, setConfig] = useState<Config | null>(null)
  const [erro, setErro] = useState(false)
  const [gestor, setGestor] = useState(false)
  const { fila, recarregar } = useFila(null)
  const [texto, setTexto] = useState('')
  const [horas, setHoras] = useState('4')
  const [ajustes, setAjustes] = useState('/minha-clinica?aba=atendimento')
  useEffect(() => { setGestor(perfilAtual() === 'gestor'); carregarConfig().then(setConfig).catch(() => setErro(true)); setAjustes(comDemo('/minha-clinica?aba=atendimento')) }, [])

  const copiar = async (caminho: string) => {
    const url = window.location.origin + caminho
    try { await navigator.clipboard.writeText(url); notificar('Link copiado') } catch { notificar(url, 'info') }
  }
  const abrir = (caminho: string) => window.open(comDemo(caminho), '_blank')
  const setores = (config?.setores || []).filter(s => s.ativo)
  const avisos = fila?.avisos || []
  const pecas = config?.pecas
  const nada = !!pecas && !pecas.tv && !pecas.totem

  return (
    <div className="c360-pagina atd-pagina">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {nada ? <Card><EmptyState icon={MonitorPlay} titulo="A clínica não usa TV nem totem" descricao="São opcionais. A recepção confirma a chegada e o médico avisa quem é o próximo. Quem administra a clínica pode ligar quando quiser."
        acao={gestor ? <Link className="atd-acao" href={ajustes}>Ligar em Configurações</Link> : undefined} /></Card> : erro ? <Card><EmptyState icon={MonitorPlay} titulo="Não foi possível abrir as telas" descricao="Confira a internet e abra esta página de novo. Se continuar, fale com o suporte do Clinical 360 para conferir se o módulo de atendimento está ativo." /></Card> : (
        <Card padding={0}>
          <div style={cabecalho}>
            <h2 style={tituloCard}>Salas de espera</h2>
            {gestor && <Link className="atd-link" href={ajustes}>Ajustar salas, voz e totem</Link>}
          </div>
          {!config ? <div style={linha}><span className="c360-skel" style={{ width: '100%', height: 32, borderRadius: 10 }} /></div>
            : setores.length === 0 ? <EmptyState icon={MonitorPlay} titulo="Nenhuma sala de espera cadastrada" descricao="Cadastre a sala de espera para ter o link da TV e do totem." />
            : setores.map(s => (
              <div key={s.id} className="telas-sala" style={linha}>
                <span className="atd-nome">{s.nome}</span>
                {pecas?.tv && <span className="telas-botoes">
                  <Button size="sm" variant="secondary" icon={MonitorPlay} onClick={() => abrir(`/painel/${s.painel_token}`)}>Abrir TV</Button>
                  <Button size="sm" variant="ghost" icon={Copy} onClick={() => copiar(`/painel/${s.painel_token}`)}>Copiar link da TV</Button>
                </span>}
                {!pecas?.totem ? null : s.totem_ativo && s.totem_token ? (
                  <span className="telas-botoes">
                    <Button size="sm" variant="secondary" icon={Tablet} onClick={() => abrir(`/totem/${s.totem_token}`)}>Abrir totem</Button>
                    <Button size="sm" variant="ghost" icon={Copy} onClick={() => copiar(`/totem/${s.totem_token}`)}>Copiar link do totem</Button>
                  </span>
                ) : <span className="atd-apoio">Totem desligado</span>}
              </div>
            ))}
          {pecas?.tv && <p className="atd-apoio telas-dica">Abra o link da TV no navegador da televisão e deixe em tela cheia.</p>}
        </Card>
      )}

      {pecas?.tv && <Card padding={0}>
        <div style={cabecalho}><h2 style={tituloCard}>Recados na TV <span className="atd-conta">{avisos.length || ''}</span></h2></div>
        <form className="telas-recado" onSubmit={async e => {
          e.preventDefault(); if (!texto.trim()) return
          try { await publicarRecado(texto.trim(), Number(horas)); setTexto(''); avisarFila(); recarregar(); notificar('Recado publicado na TV') } catch (er: any) { notificar(er.message, 'erro') }
        }}>
          <Input value={texto} onChange={e => setTexto(e.target.value)} aria-label="Recado para a TV" placeholder="Ex.: Hoje o estacionamento está fechado. Use a entrada lateral." maxLength={160} />
          <Select value={horas} onChange={e => setHoras(e.target.value)} aria-label="Por quanto tempo fica na TV">
            <option value="1">Por 1 hora</option><option value="4">Por 4 horas</option><option value="12">Até o fim do dia</option>
          </Select>
          <Button type="submit" disabled={!texto.trim()}>Publicar</Button>
        </form>
        {avisos.map(a => (
          <div key={a.id} style={linha}>
            <span style={{ flex: 1, minWidth: 0, fontSize: 13.5 }}>{a.texto}</span>
            <span className="atd-apoio" style={{ whiteSpace: 'nowrap' }}>até {horaCurta(a.expira_em)}</span>
            <button type="button" className="atd-link" aria-label={`Retirar o recado: ${a.texto}`} onClick={async () => { try { await retirarAviso(a.id); avisarFila(); recarregar() } catch (er: any) { notificar(er.message, 'erro') } }}>Retirar</button>
          </div>
        ))}
      </Card>}
    </div>
  )
}

const CSS = `
.telas-sala { flex-wrap: wrap; } .telas-sala .atd-nome { flex: 1 1 200px; }
.telas-botoes { display: flex; flex-wrap: wrap; gap: 4px; }
.telas-dica { margin: 0; padding: 12px 20px 16px; border-top: 1px solid var(--linha); }
.telas-recado { display: grid; grid-template-columns: minmax(0,1fr) 160px auto; gap: 8px; padding: 0 20px 18px; }
@media (max-width: 759px) { .telas-recado { grid-template-columns: minmax(0,1fr); } .telas-botoes button { min-height: 40px; } }
`
