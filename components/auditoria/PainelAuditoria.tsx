'use client'
/**
 * Painel "Registro de acessos" (Clínica > Privacidade e LGPD).
 *
 *   <PainelAuditoria />                          // escopo do usuário logado
 *   <PainelAuditoria clinicaId={c.id} />         // clínica inteira
 *   <PainelAuditoria pacienteId={p.id} />        // um paciente
 *   <PainelAuditoria demo />                     // dados de exemplo (também com ?demo=1)
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, ShieldCheck, TriangleAlert } from '@/components/icones'
import { Button, EmptyState, Field, Input, SearchInput, Select } from '@/components/ui'
import { EsqueletoConfig, Painel } from '@/components/configuracoes/base'
import { notificar } from '@/components/ui/dialogos'
import {
  usuarioAtualAuditoria, ROTULO_ACAO, ROTULO_RECURSO, ROTULO_USUARIO, ACOES_AUDITORIA, RECURSOS_AUDITORIA,
  type RegistroAuditoria,
} from '@/lib/auditoria'
import {
  buscarAuditoria, dadosDemoAuditoria, fmtDataHora, gerarCSV, baixarArquivo, resumoUA, type FiltrosAuditoria,
} from './util'
import { ehDemo } from '@/lib/demo'

const POR_PAGINA = 50

export default function PainelAuditoria({ clinicaId, medicoId, pacienteId, demo }: {
  clinicaId?: string | null
  medicoId?: string | null
  pacienteId?: string | null
  demo?: boolean
}) {
  const [modoDemo, setModoDemo] = useState(!!demo)
  const [escopo, setEscopo] = useState<{ clinicaId?: string | null; medicoId?: string | null; pacienteId?: string | null } | null>(null)
  const [registros, setRegistros] = useState<RegistroAuditoria[]>([])
  const [total, setTotal] = useState(0)
  const [pagina, setPagina] = useState(1)
  const [carregando, setCarregando] = useState(true)
  const [tabelaAusente, setTabelaAusente] = useState(false)
  const [erro, setErro] = useState('')
  const [exportando, setExportando] = useState(false)

  const [busca, setBusca] = useState('')
  const [acao, setAcao] = useState('')
  const [recurso, setRecurso] = useState('')
  const [usuarioTipo, setUsuarioTipo] = useState('')
  const [de, setDe] = useState('')
  const [ate, setAte] = useState('')

  // Escopo: props explícitas ou usuário logado
  useEffect(() => {
    let d = !!demo
    try { if (ehDemo()) d = true } catch {}
    setModoDemo(d)
    if (clinicaId || medicoId || pacienteId) { setEscopo({ clinicaId, medicoId, pacienteId }); return }
    const u = usuarioAtualAuditoria()
    setEscopo(u ? { clinicaId: u.clinica_id, medicoId: u.medico_id } : {})
  }, [clinicaId, medicoId, pacienteId, demo])

  const filtros: FiltrosAuditoria | null = useMemo(() => escopo && ({
    ...escopo, acao, recurso, usuarioTipo, de, ate,
  }), [escopo, acao, recurso, usuarioTipo, de, ate])

  const carregar = useCallback(async () => {
    if (!filtros) return
    setCarregando(true); setErro('')
    if (modoDemo) {
      let lista = dadosDemoAuditoria(filtros.pacienteId)
      if (filtros.pacienteId) lista = lista.filter(r => r.paciente_id === filtros.pacienteId)
      if (acao) lista = lista.filter(r => r.acao === acao)
      if (recurso) lista = lista.filter(r => r.recurso === recurso)
      if (usuarioTipo) lista = lista.filter(r => r.usuario_tipo === usuarioTipo)
      if (de) lista = lista.filter(r => r.criado_em >= new Date(de + 'T00:00:00').toISOString())
      if (ate) lista = lista.filter(r => r.criado_em <= new Date(ate + 'T23:59:59').toISOString())
      setRegistros(lista); setTotal(lista.length); setTabelaAusente(false); setCarregando(false)
      return
    }
    if (!filtros.clinicaId && !filtros.medicoId && !filtros.pacienteId) {
      setRegistros([]); setTotal(0); setCarregando(false); return
    }
    try {
      const r = await buscarAuditoria(filtros, pagina, POR_PAGINA)
      setRegistros(r.registros); setTotal(r.total); setTabelaAusente(!!r.tabela_ausente)
      if (r.error) setErro(r.error)
    } catch (e: any) {
      setErro(e?.message || 'Confira a conexão e tente de novo.')
    } finally {
      setCarregando(false)
    }
  }, [filtros, pagina, modoDemo, acao, recurso, usuarioTipo, de, ate])

  useEffect(() => { carregar() }, [carregar])
  useEffect(() => { setPagina(1) }, [acao, recurso, usuarioTipo, de, ate])

  // Busca por texto: só na página carregada (quem / paciente / IP)
  const visiveis = useMemo(() => {
    const t = busca.trim().toLowerCase()
    if (!t) return registros
    return registros.filter(r =>
      [r.usuario_nome, r.paciente_nome, r.ip].some(v => (v || '').toLowerCase().includes(t)))
  }, [registros, busca])

  const temFiltro = !!(acao || recurso || usuarioTipo || de || ate || busca)
  const limpar = () => { setAcao(''); setRecurso(''); setUsuarioTipo(''); setDe(''); setAte(''); setBusca('') }
  const totalPaginas = Math.max(1, Math.ceil(total / POR_PAGINA))

  const exportarCSV = async () => {
    if (!filtros) return
    setExportando(true)
    try {
      let todos: RegistroAuditoria[] = []
      if (modoDemo) todos = registros
      else {
        for (let p = 1; p <= 20; p++) {
          const r = await buscarAuditoria(filtros, p, 1000)
          todos = todos.concat(r.registros)
          if (r.error || todos.length >= r.total || r.registros.length < 1000) break
        }
      }
      const t = busca.trim().toLowerCase()
      if (t) todos = todos.filter(r => [r.usuario_nome, r.paciente_nome, r.ip].some(v => (v || '').toLowerCase().includes(t)))
      if (!todos.length) { notificar('Nada para exportar com estes filtros', 'info'); return }
      const hoje = new Date().toISOString().slice(0, 10)
      baixarArquivo(gerarCSV(todos), `registro-de-acessos-${hoje}.csv`)
      notificar(`${todos.length} ${todos.length === 1 ? 'registro exportado' : 'registros exportados'}`)
    } catch {
      notificar('Não foi possível exportar. Confira a conexão e tente de novo.', 'erro')
    } finally {
      setExportando(false)
    }
  }

  return (
    <Painel largo titulo="Registro de acessos"
      descricao="Quem abriu, editou ou exportou dados de pacientes. Exigido pela LGPD e pelo CFM. Os registros não podem ser alterados."
      acao={<Button variant="secondary" icon={Download} onClick={exportarCSV} disabled={exportando || carregando || total === 0}>{exportando ? 'Exportando' : 'Exportar CSV'}</Button>}>
      <style dangerouslySetInnerHTML={{ __html: `
        .aud-filtros { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; align-items: end; }
        .aud-filtros > :first-child { grid-column: span 2; }
        .aud-tab td { height: 58px; }
        @media (max-width: 760px) {
          .aud-filtros { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .aud-tab thead { display: none; }
          .aud-tab, .aud-tab tbody, .aud-tab tr, .aud-tab td { display: block; height: auto; }
          .aud-tab tr { padding: 12px 0; border-bottom: 1px solid var(--linha); }
          .aud-tab tr:last-child { border-bottom: 0; }
          .aud-tab td { padding: 1px 0; border: 0; overflow-wrap: anywhere; }
        }
      ` }} />

      {tabelaAusente && <p role="status" style={{ margin: 0, fontSize: 13.5, color: 'var(--atencao)' }}>O registro de acessos ainda não está ativo na sua conta. Fale com o suporte do Clinical 360 para liberar.</p>}

      <div className="aud-filtros">
        <Field label="Buscar"><SearchInput value={busca} onChange={setBusca} placeholder="Pessoa, paciente ou IP" /></Field>
        <Field label="Ação">
          <Select aria-label="Ação" value={acao} onChange={e => setAcao(e.target.value)}>
            <option value="">Todas</option>
            {ACOES_AUDITORIA.map(a => <option key={a} value={a}>{ROTULO_ACAO[a]}</option>)}
          </Select>
        </Field>
        <Field label="O quê">
          <Select aria-label="O quê" value={recurso} onChange={e => setRecurso(e.target.value)}>
            <option value="">Tudo</option>
            {RECURSOS_AUDITORIA.map(r => <option key={r} value={r}>{ROTULO_RECURSO[r]}</option>)}
          </Select>
        </Field>
        <Field label="Perfil">
          <Select aria-label="Perfil" value={usuarioTipo} onChange={e => setUsuarioTipo(e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(ROTULO_USUARIO).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </Select>
        </Field>
        <Field label="De"><Input aria-label="De" type="date" value={de} onChange={e => setDe(e.target.value)} /></Field>
        <Field label="Até"><Input aria-label="Até" type="date" value={ate} onChange={e => setAte(e.target.value)} /></Field>
      </div>

      {carregando ? <EsqueletoConfig linhas={5} /> : erro ? (
        <EmptyState icon={TriangleAlert} titulo="Os registros não carregaram" descricao={erro}
          acao={<Button variant="secondary" onClick={carregar}>Tentar de novo</Button>} />
      ) : visiveis.length === 0 ? (
        <EmptyState icon={ShieldCheck}
          titulo={temFiltro ? 'Nenhum acesso com estes filtros' : 'Nenhum acesso registrado ainda'}
          descricao={temFiltro ? 'Ajuste ou limpe os filtros para ver mais registros.' : 'Cada vez que alguém abrir, editar ou exportar dados de um paciente, o acesso aparece aqui.'}
          acao={temFiltro ? <Button variant="secondary" onClick={limpar}>Limpar filtros</Button> : undefined} />
      ) : (
        <table className="cfg-tab aud-tab">
          <thead><tr><th>Quando</th><th>Quem</th><th>O que fez</th><th>Paciente</th><th>De onde</th></tr></thead>
          <tbody>
            {visiveis.map(r => {
              const det = Object.entries(r.detalhes || {}).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ')
              return (
                <tr key={r.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{fmtDataHora(r.criado_em)}</td>
                  <td><span className="nome">{r.usuario_nome || 'Usuário'}</span><small>{ROTULO_USUARIO[r.usuario_tipo] || r.usuario_tipo}</small></td>
                  <td>{ROTULO_ACAO[r.acao] || r.acao}: {ROTULO_RECURSO[r.recurso] || r.recurso}{det && <small>{det}</small>}</td>
                  <td>{r.paciente_id && !String(r.paciente_id).startsWith('demo')
                    ? <a href={'/pacientes/' + r.paciente_id} style={{ color: 'var(--texto)', fontWeight: 500 }}>{r.paciente_nome || 'Paciente'}</a>
                    : (r.paciente_nome || 'Nenhum')}</td>
                  <td>{r.ip || 'Sem IP'}{r.user_agent && <small>{resumoUA(r.user_agent)}</small>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {!carregando && !erro && total > POR_PAGINA && !modoDemo && (
        <div className="cfg-acoes" style={{ justifyContent: 'space-between' }}>
          <span className="cfg-apoio">{total} registros, página {pagina} de {totalPaginas}</span>
          <div className="cfg-acoes">
            <Button variant="secondary" size="sm" disabled={pagina <= 1} onClick={() => setPagina(p => p - 1)}>Anterior</Button>
            <Button variant="secondary" size="sm" disabled={pagina >= totalPaginas} onClick={() => setPagina(p => p + 1)}>Próxima</Button>
          </div>
        </div>
      )}
    </Painel>
  )
}
