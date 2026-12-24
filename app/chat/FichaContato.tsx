'use client'
/** Coluna da direita: quem é a pessoa, consultas, quem atende e em que etapa está. */
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { Button, Field, Select } from '@/components/ui'
import { comDemo } from '@/lib/demo'
import { consultasDemo, pacienteDemo } from '@/lib/demo-dados'
import { normalizarConvenio } from '@/lib/convenios'
import { ehAtendente } from '@/lib/sessao'
import type { ChatApi } from './useChat'
import type { Conversa, EtapaId } from './tipos'
import { CANAIS, ETAPAS, canalDe, etapaDe, telefoneLegivel } from './tipos'

const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/ de /g, ' ').replace('.', '')
const diaHora = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

/** Nomes que podem receber a conversa, começando por quem está usando. */
export const nomesParaTransferir = (api: ChatApi): string[] =>
  [api.nomeUsuario, ...api.atendentes.filter((a: any) => a.ativo !== false).map((a: any) => a.nome)].filter((n, i, l) => n && l.indexOf(n) === i)

export function FichaContato({ c, api }: { c: Conversa; api: ChatApi }) {
  const router = useRouter()
  const [paciente, setPaciente] = useState<any>(null)
  const [erro, setErro] = useState(false)
  const [consultas, setConsultas] = useState<any[]>([])
  const [proxima, setProxima] = useState<string | null>(null)
  const [soChat, setSoChat] = useState(false) // conta de atendente só acessa Mensagens
  useEffect(() => setSoChat(ehAtendente()), [])

  useEffect(() => {
    let vale = true
    setPaciente(null); setConsultas([]); setProxima(null); setErro(false)
    const id = c.paciente_id
    if (!id) return
    if (api.demo) {
      const p = pacienteDemo(id)
      setPaciente(p); if (p) setConsultas(consultasDemo(p))
      return
    }
    fetch('/api/pacientes/' + id).then(r => r.json()).then(d => { if (!vale) return; if (d.paciente) setPaciente(d.paciente); else setErro(true) }).catch(() => { if (vale) setErro(true) })
    supabase.from('consultas').select('id, criado_em, avaliacao, cids').eq('paciente_id', id).order('criado_em', { ascending: false }).limit(3)
      .then(({ data }) => { if (vale) setConsultas(data || []) })
    supabase.from('agendamentos').select('data_hora').eq('paciente_id', id).in('status', ['agendado', 'confirmado']).gte('data_hora', new Date().toISOString()).order('data_hora').limit(1)
      .then(({ data }) => { if (vale) setProxima(data?.[0]?.data_hora || null) })
    return () => { vale = false }
  }, [c.paciente_id, api.demo])

  const canal = canalDe(c)
  const nomes = nomesParaTransferir(api)
  const quem = c.modo !== 'humano' ? '__sofia__' : c.atendente_nome || '__ninguem__'
  const trocarQuem = (v: string) => v === '__sofia__' ? api.devolverIA(c) : api.transferir(c, v === '__ninguem__' ? null : v)

  return (
    <div className="msg-ficha">
      <dl>
        <div><dt>{canal === 'whatsapp' ? 'WhatsApp' : 'Canal'}</dt><dd>{canal === 'whatsapp' ? telefoneLegivel(c.telefone) : CANAIS.find(k => k.id === canal)!.label}</dd></div>
        {paciente && <>
          <div><dt>Convênio</dt><dd>{normalizarConvenio(paciente.convenio)}</dd></div>
          {proxima && <div><dt>Próxima</dt><dd>{diaHora(proxima)}</dd></div>}
          {consultas[0] && <div><dt>Última</dt><dd>{dia(consultas[0].criado_em)}</dd></div>}
          {paciente.email && <div><dt>E-mail</dt><dd title={paciente.email}>{paciente.email}</dd></div>}
          {paciente.alergias && <div><dt>Alergias</dt><dd className="alerta">{paciente.alergias}</dd></div>}
        </>}
      </dl>
      {c.paciente_id && !paciente && !erro && <span className="c360-skel" style={{ height: 60, borderRadius: 10 }} />}
      {erro && <p>Os dados do paciente não carregaram. Abra a ficha para ver tudo.</p>}
      {!c.paciente_id && <p>Este contato ainda não está ligado a um paciente. A Sofia liga sozinha quando reconhece o telefone, o CPF ou o e-mail.</p>}

      {consultas.length > 0 && (
        <div>
          <h3>Consultas anteriores</h3>
          <ul>{consultas.map(q => <li key={q.id}><span>{dia(q.criado_em)}</span>{q.avaliacao && <span title={q.avaliacao}>{q.avaliacao}</span>}</li>)}</ul>
        </div>
      )}

      <Field label="Quem atende">
        <Select aria-label="Quem atende" value={quem} onChange={e => trocarQuem(e.target.value)}>
          <option value="__sofia__">Sofia</option>
          {nomes.map(n => <option key={n} value={n}>{n}{n === api.nomeUsuario ? ' (você)' : ''}</option>)}
          {c.modo === 'humano' && c.atendente_nome && !nomes.includes(c.atendente_nome) && <option value={c.atendente_nome}>{c.atendente_nome}</option>}
          <option value="__ninguem__">Sem atendente</option>
        </Select>
      </Field>
      <Field label="Etapa">
        <Select aria-label="Etapa" value={etapaDe(c)} onChange={e => api.mudarEtapa(c, e.target.value as EtapaId)}>
          {ETAPAS.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
        </Select>
      </Field>

      {!soChat && (
        <div className="botoes">
          <Button block variant="secondary" onClick={() => router.push(comDemo('/agenda?novo=1' + (c.paciente_id ? '&paciente_id=' + c.paciente_id : '')))}>Agendar consulta</Button>
          {c.paciente_id && <Button block variant="secondary" onClick={() => router.push(comDemo('/pacientes/' + c.paciente_id))}>Abrir ficha</Button>}
        </div>
      )}
    </div>
  )
}
