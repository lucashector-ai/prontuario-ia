'use client'
/** Depois da chamada, para o médico: o texto da IA para conferir e guardar como rascunho, com a conversa ao lado. */
import ConversaConsulta from '@/components/ia/ConversaConsulta'
import { Badge, Button, Card, EmptyState, Field, Textarea } from '@/components/ui'
import { CalendarPlus, FileText, FileX, PenLine, RotateCw, Save, Video } from '@/components/icones'
import { comDemo } from '@/lib/demo'
import { cronometro } from './regras'

const CAMPOS = [['subjetivo', 'Queixa e história'], ['objetivo', 'Exame'], ['avaliacao', 'Avaliação'], ['plano', 'Conduta']] as const

export function EncerradaMedico({ paciente, pacienteId, tempo, transcricao, processando, falhou, prontuario, onCampo, onTentar, salvando, salvo, onSalvar }: {
  paciente?: string | null; pacienteId?: string | null; tempo: number; transcricao: string; processando: boolean; falhou: boolean
  prontuario: any | null; onCampo: (campo: string, v: string) => void; onTentar: () => void; salvando: boolean; salvo: boolean; onSalvar: () => void
}) {
  const ir = (rota: string) => { window.location.href = comDemo(rota) }
  const pd = prontuario ? prontuario.prontuario ?? prontuario : null
  const estado = salvo ? 'Rascunho, falta revisar e assinar' : processando ? 'A IA está escrevendo o prontuário' : pd ? 'Confira o texto e guarde no prontuário' : 'Sem prontuário escrito pela IA'
  return (
    <div className="fim">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <main>
        <section className="fim-azul">
          <div style={{ flex: '1 1 260px', minWidth: 0 }}>
            <h1>Chamada encerrada</h1>
            <p>{[paciente, tempo ? `${cronometro(tempo)} de conversa` : ''].filter(Boolean).join(', ')}</p>
            <p role="status" className="fim-estado">{estado}</p>
          </div>
          {salvo ? <button type="button" onClick={() => ir('/historico?assinar=1')}><PenLine size={17} aria-hidden />Revisar e assinar</button>
            : pd && <button type="button" disabled={salvando} onClick={onSalvar}><Save size={17} aria-hidden />{salvando ? 'Salvando' : 'Salvar no prontuário'}</button>}
        </section>

        <div className="fim-duas">
          <Card titulo="Prontuário" acao={salvo ? <Badge tone="warning" dot>Rascunho, falta revisar e assinar</Badge> : undefined}>
            {processando && !pd ? <div role="status" aria-label="Escrevendo o prontuário" style={{ display: 'grid', gap: 12 }}>{[90, 70, 90, 110].map((h, i) => <div key={i} className="c360-skel" style={{ height: h, borderRadius: 10 }} />)}</div>
              : pd ? (
                <div style={{ display: 'grid', gap: 16 }}>
                  <p className="fim-apoio">{salvo ? 'Guardado como rascunho. Para mudar o texto, abra em Revisar e assinar.' : 'Escrito pela IA a partir da conversa. Corrija o que precisar antes de salvar.'}</p>
                  {CAMPOS.map(([campo, rotulo]) => pd[campo] ? (
                    <Field key={campo} label={rotulo}><Textarea aria-label={rotulo} defaultValue={pd[campo]} rows={4} readOnly={salvo} onChange={e => onCampo(campo, e.target.value)} /></Field>
                  ) : null)}
                  {Array.isArray(pd.cids) && pd.cids.length > 0 && (
                    <div><div style={{ fontWeight: 500, fontSize: 13, marginBottom: 6 }}>CIDs sugeridos</div>
                      <ul className="fim-cids">{pd.cids.map((c: any, i: number) => <li key={i}><b>{c.codigo}</b> {c.descricao}</li>)}</ul></div>
                  )}
                </div>
              ) : falhou ? <EmptyState icon={FileX} titulo="O prontuário não foi escrito" descricao="A conversa está guardada ao lado. Confira a internet e tente de novo." acao={<Button icon={RotateCw} onClick={onTentar}>Tentar de novo</Button>} />
                : <EmptyState icon={FileText} titulo="Não há conversa para escrever o prontuário" descricao="A gravação estava parada ou foi curta demais. Você pode escrever o prontuário na nova consulta."
                  acao={<Button onClick={() => ir('/nova-consulta?' + new URLSearchParams({ paciente_id: pacienteId || '', paciente_nome: paciente || '' }))}>Escrever o prontuário</Button>} />}
          </Card>
          <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
            <Card titulo="Conversa">
              {transcricao ? <div className="fim-conversa" tabIndex={0} role="region" aria-label="Texto da conversa"><ConversaConsulta texto={transcricao} compacto /></div>
                : <p className="fim-apoio">{processando ? 'O texto aparece aqui quando a leitura do áudio terminar.' : 'Nenhuma conversa gravada.'}</p>}
            </Card>
            <Card titulo="Próximo passo">
              <div style={{ display: 'grid', gap: 8 }}>
                <Button variant="secondary" block icon={CalendarPlus} onClick={() => ir('/agenda')}>Agendar retorno</Button>
                <Button variant="secondary" block icon={FileText} onClick={() => ir('/historico')}>Ver consultas</Button>
                <Button variant="secondary" block icon={Video} onClick={() => ir('/teleconsulta')}>Voltar para Teleconsulta</Button>
              </div>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}

const CSS = `
.fim { min-height: 100dvh; background: var(--fundo); padding: 24px; box-sizing: border-box; }
.fim main { max-width: 1120px; margin: 0 auto; display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; }
.fim-azul { display: flex; align-items: center; flex-wrap: wrap; gap: 16px 24px; padding: 24px; border-radius: 16px; background: var(--tela-azul); color: #fff; }
.fim-azul h1 { margin: 0; font-size: 26px; font-weight: 500; letter-spacing: -.035em; line-height: 1.15; }
.fim-azul p { margin: 5px 0 0; font-size: 15px; } .fim-azul .fim-estado { font-weight: 500; margin-top: 12px; }
.fim-azul button { display: inline-flex; align-items: center; justify-content: center; gap: 9px; height: 44px; padding: 0 18px; border: 0; border-radius: 12px; background: #fff; color: var(--tinta); font: inherit; font-size: 14.5px; font-weight: 500; cursor: pointer; }
.fim-azul button:focus-visible { outline: 2px solid #fff; outline-offset: 3px; } .fim-azul button:disabled { opacity: .7; }
.fim-duas { display: grid; grid-template-columns: minmax(0,1fr) 340px; gap: 16px; align-items: start; }
.fim-apoio { margin: 0; font-size: 13px; color: var(--texto-3); }
.fim-cids { list-style: none; margin: 0; padding: 0; display: grid; gap: 5px; } .fim-cids b { font-weight: 600; margin-right: 6px; }
.fim-conversa { max-height: 46vh; overflow-y: auto; border-radius: 8px; }
@media (max-width: 900px) { .fim { padding: 12px; } .fim-duas { grid-template-columns: minmax(0,1fr); } .fim-azul button { width: 100%; } }
`
