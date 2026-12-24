'use client'
/**
 * Unidades da conta (rede): números de cada unidade lado a lado, entrar em outra unidade
 * e cadastrar unidade nova. Cada unidade tem agenda, equipe, fila e TV próprias.
 */
import { useEffect, useState } from 'react'
import { Building2, Plus } from '@/components/icones'
import { Badge, Button, EmptyState, Field, Input, Modal, ModalAcoes } from '@/components/ui'
import { EsqueletoConfig, Painel } from '@/components/configuracoes/base'
import { notificar } from '@/components/ui/dialogos'
import { trocarDeUnidade } from '@/lib/unidades-cliente'
import { avisoDemo, ehDemo } from '@/lib/demo'

// Demonstração: rede fictícia com duas unidades
const UNIDADES_DEMO: { organizacao: any; unidades: U[] } = {
  organizacao: { nome: 'Rede Bem Viver' },
  unidades: [
    { id: 'demo', nome: 'Clínica Bem Viver', apelido: 'Centro', atual: true, equipe: 5, medicos: 3, pacientes: 1284, hoje: { agendados: 23, atendidos: 11 }, mes: { consultas: 412 } },
    { id: 'demo-un-2', nome: 'Clínica Bem Viver Zona Sul', apelido: 'Zona Sul', atual: false, equipe: 4, medicos: 2, pacientes: 638, hoje: { agendados: 14, atendidos: 6 }, mes: { consultas: 231 } },
  ],
}

type U = { id: string; nome: string; apelido: string | null; atual: boolean; equipe: number; medicos: number; pacientes: number | null; hoje: { agendados: number | null; atendidos: number | null }; mes: { consultas: number | null } }

export function Unidades() {
  const [dados, setDados] = useState<{ organizacao: any; unidades: U[] } | null>(null)
  const [erro, setErro] = useState('')
  const [nova, setNova] = useState(false)
  const [form, setForm] = useState({ nome: '', apelido: '', telefone: '', endereco: '' })
  const [salvando, setSalvando] = useState(false)

  const carregar = () => ehDemo() ? Promise.resolve(setDados(UNIDADES_DEMO)) : fetch('/api/unidades').then(async r => { const j = await r.json(); if (!r.ok) setErro(j.error || 'Não foi possível carregar as unidades. Recarregue a página.'); else setDados(j) }).catch(() => setErro('Sem conexão com a internet. Confira e recarregue a página.'))
  useEffect(() => { carregar() }, [])

  async function criar() {
    if (!form.nome.trim()) return notificar('Dê um nome para a unidade.', 'erro')
    if (ehDemo()) { setNova(false); avisoDemo(); return }
    setSalvando(true)
    try {
      const r = await fetch('/api/unidades', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      const j = await r.json(); if (!r.ok) throw new Error(j.error)
      notificar(`Unidade ${j.unidade.nome} criada. Entre nela para cadastrar a equipe, as salas e a agenda.`)
      setNova(false); setForm({ nome: '', apelido: '', telefone: '', endereco: '' }); carregar()
    } catch (e: any) { notificar(e.message || 'Não foi possível criar a unidade. Tente de novo.', 'erro') } finally { setSalvando(false) }
  }

  const n = (v: number | null | undefined) => v == null ? 'Sem dados' : v.toLocaleString('pt-BR')
  const entrar = (id: string) => ehDemo() ? avisoDemo('Demonstração: a troca de unidade não está disponível.') : trocarDeUnidade(id).catch(e => notificar(e.message, 'erro'))

  return (
    <>
      <Painel largo titulo="Unidades" acao={!erro && <Button icon={Plus} onClick={() => setNova(true)}>Nova unidade</Button>}
        descricao="Cada unidade tem agenda, equipe, fila e TV próprias. Quem trabalha em mais de uma troca pelo menu da conta.">
        {erro ? <EmptyState icon={Building2} titulo="As unidades não carregaram" descricao={erro} /> : !dados ? <EsqueletoConfig linhas={3} /> : (
          <table className="cfg-tab">
            <thead><tr><th>{dados.organizacao?.nome || 'Unidade'}</th><th className="num so-largo">Equipe</th><th className="num so-largo">Agendados hoje</th><th className="num so-largo">Atendidos hoje</th><th className="num so-largo">Consultas no mês</th><th /></tr></thead>
            <tbody>
              {dados.unidades.map(u => (
                <tr key={u.id} style={{ height: 58 }}>
                  <td><span className="nome">{u.apelido || u.nome}</span><small>{u.apelido ? `${u.nome}, ` : ''}{u.medicos} médico{u.medicos === 1 ? '' : 's'}<span className="so-curto">, {n(u.mes.consultas)} consultas no mês</span></small></td>
                  <td className="num so-largo">{u.equipe}</td>
                  <td className="num so-largo">{n(u.hoje.agendados)}</td>
                  <td className="num so-largo">{n(u.hoje.atendidos)}</td>
                  <td className="num so-largo">{n(u.mes.consultas)}</td>
                  <td className="fim">{u.atual ? <Badge tone="info" dot>Você está aqui</Badge> : <button type="button" className="cfg-link" onClick={() => entrar(u.id)} aria-label={`Entrar em ${u.apelido || u.nome}`}>Entrar</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Painel>

      {nova && (
        <Modal titulo="Nova unidade" onClose={() => setNova(false)} largura={480}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Field label="Nome que o paciente vê"><Input value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} placeholder="Ex.: Clínica São Lucas Centro" /></Field>
            <Field label="Apelido interno" hint="Opcional. Aparece no seletor de unidade."><Input value={form.apelido} onChange={e => setForm(f => ({ ...f, apelido: e.target.value }))} placeholder="Ex.: Centro" /></Field>
            <Field label="Telefone"><Input value={form.telefone} onChange={e => setForm(f => ({ ...f, telefone: e.target.value }))} /></Field>
            <Field label="Endereço"><Input value={form.endereco} onChange={e => setForm(f => ({ ...f, endereco: e.target.value }))} /></Field>
          </div>
          <ModalAcoes>
            <Button variant="secondary" onClick={() => setNova(false)}>Cancelar</Button>
            <Button onClick={criar} disabled={salvando}>{salvando ? 'Criando' : 'Criar unidade'}</Button>
          </ModalAcoes>
        </Modal>
      )}
    </>
  )
}
