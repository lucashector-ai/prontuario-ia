'use client'
/**
 * Triagem: a tela da enfermagem. Chama da fila da triagem (TV), registra queixa e
 * sinais vitais, vê a sugestão de cor (com o motivo) e manda para a fila do médico,
 * que passa a ordenar pela gravidade. ?demo=1 roda com dados de exemplo.
 */
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle, BellRing, HeartPulse, Megaphone, Send, Settings2, UserX } from '@/components/icones'
import { usePageHeader } from '@/components/shell/header-context'
import { AcoesDoCabecalho, Button, Card, EmptyState, Field, Input, Select, Textarea } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { useFila } from '@/lib/atendimento/useFila'
import { perfilAtual } from '@/lib/atendimento/posto'
import { comDemo } from '@/lib/demo'
import { abrirFicha, avisarFila, carregarConfig, carregarFicha, chamarTriagem, ehDemo, mudar, registrarTriagem, type Config, type Ficha } from '@/lib/atendimento/cliente'
import { RISCOS, SEM_PECAS, imc, minutosDesde, ordenarFila, sugerirRisco, type Atendimento, type Risco } from '@/lib/atendimento/comum'
import { SeloPrioridade, SenhaChip, esperaTexto, idade } from '@/components/atendimento/partes'
import { cabecalho, linha, tituloCard } from '@/components/atendimento/blocos'

const CHAVE_SALA = 'c360-triagem-sala'
const CHAVE_ATUAL = 'c360-triagem-atual'

export default function TriagemPage() {
  const router = useRouter()
  const { fila, carregando, erro, recarregar } = useFila()
  const [config, setConfig] = useState<Config | null>(null)
  const [salaId, setSalaId] = useState('')
  const [atualId, setAtualId] = useState<string | null>(null)
  const [chamando, setChamando] = useState(false)
  const [agora, setAgora] = useState(() => Date.now())
  const demo = ehDemo()

  useEffect(() => {
    carregarConfig().then(c => {
      setConfig(c)
      let s = ''
      try { s = localStorage.getItem(CHAVE_SALA) || '' } catch {}
      setSalaId(c.consultorios.some(x => x.id === s && x.ativo) ? s : '')
    }).catch(() => setConfig({ setores: [], consultorios: [], pecas: SEM_PECAS }))
    try { setAtualId(sessionStorage.getItem(CHAVE_ATUAL)) } catch {}
    const t = setInterval(() => setAgora(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  const escolherSala = (id: string) => { setSalaId(id); try { localStorage.setItem(CHAVE_SALA, id) } catch {} }
  const definirAtual = (id: string | null) => { setAtualId(id); try { id ? sessionStorage.setItem(CHAVE_ATUAL, id) : sessionStorage.removeItem(CHAVE_ATUAL) } catch {} }

  const todos = fila?.atendimentos || []
  const espera = useMemo(() => ordenarFila(todos.filter(a => a.status === 'aguardando_triagem')), [todos])
  const emTriagem = todos.filter(a => a.status === 'em_triagem')
  const atual = emTriagem.find(a => a.id === atualId) || null
  const outros = emTriagem.filter(a => a.id !== atualId)
  const triadosHoje = todos.filter(a => a.risco).length
  const sala = config?.consultorios.find(c => c.id === salaId)
  const pecas = fila?.pecas || SEM_PECAS
  const salas = config?.consultorios.filter(c => c.ativo) || []
  const faltaSala = salas.length > 0 && !salaId   // clínica sem salas cadastradas tria sem escolher sala
  const perfil = perfilAtual()

  // Enfermagem entra por aqui: se a clínica não usa triagem, o lugar dela é Agora
  useEffect(() => {
    if (fila && !fila.pecas.triagem && perfil === 'enfermagem' && !fila.atendimentos.some(a => ['aguardando_triagem', 'em_triagem'].includes(a.status))) router.replace(comDemo('/atendimento/agora'))
  }, [fila, perfil, router])

  const chamar = async (atendimentoId?: string, rechamar = false) => {
    if (!config) return   // ainda não sabemos se a clínica tem salas de triagem
    if (faltaSala) { notificar('Escolha a sala de triagem para o paciente saber aonde ir', 'erro'); return }
    setChamando(true)
    try {
      const r = await chamarTriagem({ consultorio_id: salaId || null, atendimento_id: atendimentoId, rechamar })
      if (r.fila_vazia || !r.atendimento) notificar('Ninguém aguardando triagem', 'info')
      else { definirAtual(r.atendimento.id); const quem = [r.atendimento.senha, r.atendimento.paciente?.nome?.split(' ')[0]].filter(Boolean).join(', ') || 'o paciente'; notificar(pecas.tv ? `Chamando ${quem} para a triagem` : `A recepção foi avisada para chamar ${quem}`) }
      avisarFila(); recarregar()
    } catch (e: any) { notificar(e.message, 'erro') } finally { setChamando(false) }
  }

  usePageHeader('Triagem', !fila ? 'Sinais vitais e classificação de risco antes do médico'
    : `${espera.length ? `${espera.length} aguardando` : 'Ninguém aguardando'}, ${triadosHoje} ${triadosHoje === 1 ? 'triagem feita' : 'triagens feitas'} hoje`)

  if (erro?.faltaMigration) return <div className="c360-pagina"><Card><EmptyState icon={Settings2} titulo="A triagem ainda não está ativa" descricao="Fale com o suporte do Clinical 360 para liberar a triagem na sua conta." /></Card></div>

  return (
    <div className="c360-pagina atd-pagina">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {!atual && (
        <AcoesDoCabecalho>
          <Button icon={Megaphone} onClick={() => chamar()} disabled={!config || chamando || !espera.length || faltaSala}>
            {chamando ? 'Chamando' : espera[0]?.senha ? `Chamar próximo, ${espera[0].senha}` : 'Chamar próximo'}
          </Button>
        </AcoesDoCabecalho>
      )}

      {fila && !pecas.triagem && (
        <Card className="tri-aviso">
          <HeartPulse size={18} color="var(--icone)" aria-hidden />
          <span>A triagem está desligada: o paciente vai da chegada direto para o médico.{perfil !== 'gestor' && ' Quem administra a clínica pode ligar em Configurações.'}</span>
          {perfil === 'gestor' && <Button size="sm" variant="secondary" onClick={() => router.push(comDemo('/minha-clinica?aba=atendimento'))}>Ligar triagem</Button>}
        </Card>
      )}
      {erro && !erro.faltaMigration && (
        <Card className="tri-aviso" role="alert"><span>{erro.msg}</span><Button size="sm" variant="secondary" onClick={recarregar}>Tentar de novo</Button></Card>
      )}

      <div className="atd-duas">
        <div className="atd-coluna">
          {atual ? (
            <FormTriagem key={atual.id} at={atual} chamando={chamando}
              onRechamar={() => chamar(atual.id, true)}
              onAusente={async () => { try { await mudar(atual.id, 'ausente'); definirAtual(null); avisarFila(); recarregar() } catch (e: any) { notificar(e.message, 'erro') } }}
              onPronto={() => { definirAtual(null); avisarFila(); recarregar() }} />
          ) : (
            <Card>
              <EmptyState icon={HeartPulse} titulo={faltaSala ? 'Escolha a sala de triagem' : espera.length ? (espera[0].senha ? `Próxima senha: ${espera[0].senha}` : `Próximo: ${espera[0].paciente?.nome || 'paciente'}`) : sala ? `${sala.nome} livre` : 'Triagem livre'}
                descricao={faltaSala ? 'O paciente é chamado para a sala que você escolher ao lado.' : espera.length ? `${espera[0].paciente?.nome || 'O paciente'} é o próximo da fila. Chame pelo botão no topo da tela.` : 'Quando a recepção confirmar uma chegada, o paciente aparece aqui.'} />
            </Card>
          )}
        </div>

        <aside className="atd-coluna">
          {config && salas.length > 0 && (
            <Card>
              <Field label="Sala de triagem">
                <Select value={salaId} onChange={e => escolherSala(e.target.value)} aria-label="Sala de triagem">
                  <option value="">Escolha a sala</option>
                  {salas.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </Select>
              </Field>
            </Card>
          )}
          <Card padding={0}>
            <div style={cabecalho}><h2 style={tituloCard}>Aguardando triagem <span className="atd-conta">{espera.length}</span></h2></div>
            {carregando && !fila ? <div style={linha}><span className="c360-skel" style={{ width: '100%', height: 14, borderRadius: 6 }} /></div>
              : espera.length === 0 ? <p className="atd-apoio" style={{ margin: 0, padding: '0 20px 18px' }}>Ninguém aguardando.</p>
              : espera.map(a => (
                <div key={a.id} style={linha}>
                  <SenhaChip senha={a.senha} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="atd-nome" style={{ whiteSpace: 'nowrap' }}>{a.paciente?.nome?.split(' ').slice(0, 2).join(' ')}</div>
                    <div className="atd-apoio">há {esperaTexto(minutosDesde(a.chegada_em, agora)).replace('agora', 'menos de 1 min')}</div>
                    <SeloPrioridade prioridade={a.prioridade} />
                  </div>
                  <button type="button" className="atd-acao" onClick={() => chamar(a.id)} disabled={!config || chamando || !!atual || faltaSala} aria-label={`Chamar ${a.paciente?.nome || a.senha}`}>Chamar</button>
                </div>
              ))}
          </Card>
          {outros.length > 0 && (
            <Card padding={0}>
              <div style={cabecalho}><h2 style={tituloCard}>Em triagem em outras salas</h2></div>
              {outros.map(a => (
                <div key={a.id} style={linha}>
                  <SenhaChip senha={a.senha} /><span className="atd-nome" style={{ flex: 1 }}>{a.paciente?.nome?.split(' ')[0]}</span>
                  <button type="button" className="atd-link" onClick={() => definirAtual(a.id)} aria-label={`Assumir a triagem de ${a.paciente?.nome || a.senha}`}>Assumir</button>
                </div>
              ))}
            </Card>
          )}
        </aside>
      </div>
    </div>
  )
}

type Campos = Record<'pa_sistolica' | 'pa_diastolica' | 'fc' | 'fr' | 'temperatura' | 'spo2' | 'glicemia' | 'peso' | 'altura', string>
const VAZIO: Campos = { pa_sistolica: '', pa_diastolica: '', fc: '', fr: '', temperatura: '', spo2: '', glicemia: '', peso: '', altura: '' }

function FormTriagem({ at, chamando, onRechamar, onAusente, onPronto }: { at: Atendimento; chamando: boolean; onRechamar: () => void; onAusente: () => void; onPronto: () => void }) {
  const [ficha, setFicha] = useState<Ficha | null>(null)
  const [v, setV] = useState<Campos>(VAZIO)
  const [dor, setDor] = useState<number | null>(null)
  const [queixa, setQueixa] = useState('')
  const [obs, setObs] = useState('')
  const [risco, setRisco] = useState<Risco | null>(null)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => { if (at.paciente_id) carregarFicha(at.paciente_id, at.agendamento_id).then(setFicha).catch(() => {}) }, [at.paciente_id, at.agendamento_id])

  const num = (x: string) => (x.trim() === '' ? null : Number(x.replace(',', '.')))
  const sugestao = useMemo(() => sugerirRisco({
    pa_sistolica: num(v.pa_sistolica), pa_diastolica: num(v.pa_diastolica), fc: num(v.fc), fr: num(v.fr),
    temperatura: num(v.temperatura), spo2: num(v.spo2), glicemia: num(v.glicemia), dor,
  }), [v, dor])
  const escolhido = risco || sugestao.risco
  const indiceImc = imc(num(v.peso), num(v.altura))
  const anos = idade(at.paciente?.data_nascimento)
  const set = (k: keyof Campos) => (e: React.ChangeEvent<HTMLInputElement>) => setV(o => ({ ...o, [k]: e.target.value.replace(/[^\d.,]/g, '').slice(0, 5) }))

  const salvar = async () => {
    setSalvando(true)
    try {
      const dados: Record<string, any> = { risco: escolhido, queixa: queixa.trim() || null, observacoes: obs.trim() || null, dor }
      for (const k of Object.keys(v) as (keyof Campos)[]) dados[k] = num(v[k])
      await registrarTriagem(at.id, dados)
      notificar(`Triagem salva. ${at.paciente?.nome?.split(' ')[0] || at.senha} foi para a fila do médico`)
      onPronto()
    } catch (e: any) { notificar(e.message, 'erro'); setSalvando(false) }
  }

  const sugerido = RISCOS.find(r => r.valor === sugestao.risco)!
  const pessoa = [anos !== null ? `${anos} anos` : null, at.medico?.nome, ficha?.agendamento?.motivo].filter(Boolean).join(', ')
  const campo = (k: keyof Campos, label: string, exemplo: string, decimal = false) => (
    <Field label={label}><Input aria-label={label} value={v[k]} onChange={set(k)} placeholder={exemplo} inputMode={decimal ? 'decimal' : 'numeric'} /></Field>
  )

  return (
    <>
      <Card>
        <div className="tri-topo">
          {at.senha && <span className="tri-senha">{at.senha}</span>}
          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <button type="button" className="atd-paciente" style={{ fontSize: 17, fontWeight: 600, letterSpacing: '-.02em' }} onClick={() => abrirFicha(at.paciente_id)} title="Abrir a ficha">{at.paciente?.nome}</button>
            <div className="atd-apoio">{pessoa}</div>
            <SeloPrioridade prioridade={at.prioridade} />
            {ficha?.paciente.alergias && <div className="tri-alergia"><AlertTriangle size={15} aria-hidden /> Alergia: {ficha.paciente.alergias}</div>}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="ghost" icon={UserX} onClick={onAusente}>Não apareceu</Button>
            <Button variant="secondary" icon={BellRing} onClick={onRechamar} disabled={chamando}>Chamar de novo</Button>
          </div>
        </div>
      </Card>

      <Card titulo="Queixa e sinais vitais">
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 16 }}>
          <Field label="Queixa principal"><Textarea aria-label="Queixa principal" value={queixa} onChange={e => setQueixa(e.target.value)} rows={2} placeholder="Ex.: dor no peito há 2 horas, piora ao esforço" autoFocus /></Field>
          <div className="tri-sinais">
            <Field label="Pressão (mmHg)">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Input aria-label="Pressão máxima" value={v.pa_sistolica} onChange={set('pa_sistolica')} placeholder="120" inputMode="numeric" />
                <span aria-hidden className="atd-apoio">por</span>
                <Input aria-label="Pressão mínima" value={v.pa_diastolica} onChange={set('pa_diastolica')} placeholder="80" inputMode="numeric" />
              </div>
            </Field>
            {campo('fc', 'Batimentos (bpm)', '78')}
            {campo('fr', 'Respiração (irpm)', '16')}
            {campo('temperatura', 'Temperatura (°C)', '36,5', true)}
            {campo('spo2', 'Saturação (%)', '98')}
            {campo('glicemia', 'Glicemia (mg/dL)', 'Opcional')}
            {campo('peso', 'Peso (kg)', '70', true)}
            {campo('altura', `Altura (cm)${indiceImc ? `, IMC ${indiceImc}` : ''}`, '170')}
          </div>
          <Field label="Dor, de 0 (sem dor) a 10 (a pior possível)">
            <div role="group" aria-label="Nota da dor" className="tri-dor">
              {Array.from({ length: 11 }, (_, n) => <button key={n} type="button" aria-pressed={dor === n} aria-label={`Dor ${n}`} onClick={() => setDor(dor === n ? null : n)}>{n}</button>)}
            </div>
          </Field>
        </div>
      </Card>

      <Card titulo="Classificação de risco">
        <div className="tri-sugestao" aria-live="polite">
          <i style={{ background: sugerido.cor }} aria-hidden />
          <div><b>Sugestão: {sugerido.label}</b>, {sugerido.prazo}
            <div className="atd-apoio">{sugestao.motivos.length ? sugestao.motivos.join(', ') : 'Sinais vitais dentro do esperado. Escolha um risco maior se a queixa pedir.'}</div>
          </div>
        </div>
        <div role="radiogroup" aria-label="Classificação de risco" className="tri-riscos">
          {RISCOS.map(r => (
            <button key={r.valor} type="button" role="radio" aria-checked={escolhido === r.valor} onClick={() => setRisco(r.valor)}>
              <span><i style={{ background: r.cor }} aria-hidden />{r.label}</span>
              <span className="atd-apoio">{r.descricao.replace(' — ', ', ')}, {r.prazo}</span>
            </button>
          ))}
        </div>
        <Field label="Observações (opcional)" style={{ marginTop: 16 }}><Textarea aria-label="Observações" value={obs} onChange={e => setObs(e.target.value)} rows={2} placeholder="Ex.: veio com a filha e trouxe exames" /></Field>
        <div className="tri-fim">
          <span className="atd-apoio">Vai para a fila como <b>{RISCOS.find(r => r.valor === escolhido)!.label}</b></span>
          <Button size="lg" icon={Send} onClick={salvar} disabled={salvando}>{salvando ? 'Salvando' : 'Enviar para o médico'}</Button>
        </div>
      </Card>
    </>
  )
}

const CSS = `
.tri-aviso { display: flex; align-items: center; gap: 12px; padding: 12px 20px !important; font-size: 13.5px; line-height: 1.5; } .tri-aviso > span { flex: 1; min-width: 0; }
.tri-topo { display: flex; align-items: flex-start; gap: 18px; flex-wrap: wrap; }
.tri-senha { font-size: 34px; font-weight: 500; letter-spacing: -.045em; line-height: 1.15; font-variant-numeric: tabular-nums; }
.tri-alergia { display: flex; align-items: center; gap: 6px; margin-top: 6px; font-size: 13px; font-weight: 500; color: var(--erro); }
.tri-sinais { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 14px 12px; }
.tri-dor { display: grid; grid-template-columns: repeat(11, minmax(0, 44px)); gap: 4px; }
.tri-dor button { height: 36px; padding: 0; border: 1px solid var(--contorno); border-radius: 10px; background: #fff; color: var(--texto-2); font: inherit; font-variant-numeric: tabular-nums; cursor: pointer; }
.tri-dor button:hover { background: var(--apagado); } .tri-dor button[aria-pressed=true] { background: var(--azul-suave); border-color: var(--azul); color: var(--azul-texto); font-weight: 600; }
.tri-sugestao { display: flex; gap: 10px; margin-bottom: 14px; padding: 12px 14px; border-radius: 10px; background: var(--apagado); font-size: 13.5px; line-height: 1.5; } .tri-sugestao b { font-weight: 500; }
.tri-sugestao i, .tri-riscos i { width: 10px; height: 10px; border-radius: 3px; flex: none; } .tri-sugestao i { margin-top: 5px; }
.tri-riscos { display: grid; grid-template-columns: repeat(5, minmax(0,1fr)); gap: 8px; }
.tri-riscos button { display: grid; align-content: start; gap: 4px; padding: 11px 12px; border: 1px solid var(--contorno); border-radius: 12px; background: #fff; font: inherit; color: var(--texto); text-align: left; cursor: pointer; }
.tri-riscos button:hover { background: var(--apagado); } .tri-riscos button[aria-checked=true] { border-color: var(--azul); background: var(--azul-suave); box-shadow: inset 0 0 0 1px var(--azul); }
.tri-riscos button > span:first-child { display: flex; align-items: center; gap: 8px; font-size: 13.5px; font-weight: 500; }
.tri-fim { display: flex; align-items: center; justify-content: flex-end; gap: 14px; flex-wrap: wrap; margin-top: 16px; } .tri-fim b { font-weight: 500; color: var(--texto); }
@media (max-width: 1100px) { .tri-riscos { grid-template-columns: repeat(auto-fill, minmax(160px,1fr)); } }
@media (max-width: 759px) { .tri-sinais { grid-template-columns: repeat(2, minmax(0,1fr)); } .tri-dor { grid-template-columns: repeat(6, minmax(0,1fr)); } .tri-dor button { height: 40px; } .tri-riscos { grid-template-columns: minmax(0,1fr); } .tri-fim > button { width: 100%; } }
`
