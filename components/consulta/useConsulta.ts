'use client'
/**
 * O caminho da consulta: ouvir → escrever com a IA → rascunho → revisar → assinar.
 * Usado pela Nova consulta, pelo Consultório e pelo Ditado (que só organiza o texto: `salvar: false`).
 *
 * - Tudo o que a IA gera é salvo na hora como rascunho; as edições do rascunho se salvam sozinhas.
 * - Só o médico da consulta assina, e quem confere é o servidor.
 * - Na demonstração não há microfone, IA nem banco: a conversa e o prontuário são de exemplo.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { notificar } from '@/components/ui/dialogos'
import { camposConsentimento } from '@/components/atendimento/ConsentimentoGravacao'
import { FALAS_DEMO, prontuarioDemo, simularTranscricaoDemo } from '@/components/atendimento/prontuarioDemo'
import { registrarAcesso } from '@/lib/auditoria'
import { avisoDemo, ehDemo } from '@/lib/demo'
import { modeloParaRequisicao, type ModeloProntuario } from '@/lib/ai/modelos-prontuario'
import { supabase } from '@/lib/supabase'
import { lerAoVivo } from '@/lib/transcricao/aoVivo'
import { lerConversa } from '@/lib/transcricao/papeis'
import { useTranscricao } from '@/lib/transcricao/useTranscricao'
import type { Ditos } from '@/lib/consulta/ditos'
import { podeAssinar, salvarProntuario, textoParaSalvar, type Assinatura } from './assinatura'
import { consultasDoDemo } from './demo'

export type Estado = 'inicio' | 'ouvindo' | 'escrevendo' | 'pronto' | 'erro'
export type CampoSoap = 'subjetivo' | 'objetivo' | 'avaliacao' | 'plano'
export type Prontuario = {
  subjetivo?: string; objetivo?: string; avaliacao?: string; plano?: string; receita?: string | null
  cids?: { codigo: string; descricao: string; justificativa?: string }[]; hipoteses?: { nome: string; probabilidade?: string; justificativa?: string }[]
  alertas?: string[]; resumo_copiloto?: string; secoes?: { titulo: string; conteudo: string }[]
  ditos?: Ditos   // atestado e exames falados: valem só nesta tela, não vão para o banco
  [k: string]: any
}
export const PARTES: { campo: CampoSoap; titulo: string }[] = [
  { campo: 'subjetivo', titulo: 'Queixa e história' }, { campo: 'objetivo', titulo: 'Exame físico' }, { campo: 'avaliacao', titulo: 'Avaliação' }, { campo: 'plano', titulo: 'Conduta' },
]
const VAZIO = /^\s*(n[ãa]o (foi )?(mencionad|citad|informad|relatad)[oa]s?.*)?$/i
/** A IA escreveu algo nesta parte? ("Não mencionado na consulta" não conta.) */
export const temConteudo = (t?: string | null) => !VAZIO.test(t || '')

type Guardado = { transcricao?: string; prontuario?: Prontuario | null; consultaId?: string | null; assinatura?: Assinatura; assinadoEm?: string | null; editado?: boolean }
const CHAVE = (id: string) => 'c360-consulta-' + id
export function lerGuardado(id: string): Guardado | null {
  try { return JSON.parse(sessionStorage.getItem(CHAVE(id)) || 'null') } catch { return null }
}
const lerInicial = (chave?: string) => (chave && typeof window !== 'undefined' ? lerGuardado(chave) : null)

export function useConsulta({ medicoId, pacienteId, especialidade, chave, modelo, salvar: guarda = true }: {
  medicoId?: string | null; pacienteId?: string | null
  especialidade?: string | null        // a IA usa os termos da área de quem atende
  chave?: string                       // guarda o andamento neste navegador (consultório)
  modelo?: ModeloProntuario | null
  salvar?: boolean                     // false: não grava em consultas
}) {
  const demo = useMemo(ehDemo, [])
  const [inicial] = useState(() => lerInicial(chave))
  const [estado, setEstado] = useState<Estado>(inicial?.prontuario ? 'pronto' : (inicial?.transcricao || '').trim().length > 10 ? 'erro' : 'inicio')
  const [transcricao, setTranscricao] = useState(inicial?.transcricao || '')
  const [prontuario, setProntuario] = useState<Prontuario | null>(inicial?.prontuario || null)
  const [consultaId, setConsultaId] = useState<string | null>(inicial?.consultaId || null)
  const [assinatura, setAssinatura] = useState<Assinatura>(inicial?.assinatura ?? null)
  const [assinadoEm, setAssinadoEm] = useState<string | null>(inicial?.assinadoEm || null)
  const [dono, setDono] = useState<string | null>(null)          // médico da consulta aberta pelo id
  const [segundos, setSegundos] = useState(0)
  const [gravada, setGravada] = useState(false)
  const [erroMsg, setErroMsg] = useState('A consulta parou antes de o prontuário ficar pronto.')   // só aparece se voltou no meio
  const [autorizou, setAutorizou] = useState(false)              // consentimento para gravar (LGPD)
  const [editado, setEditado] = useState(!!inicial?.editado)
  const [salvando, setSalvando] = useState(false)
  const [falhou, setFalhou] = useState('')                       // última gravação não entrou
  const [assinando, setAssinando] = useState(false)
  const [prontas, setProntas] = useState<boolean[] | null>(null)

  const aoTexto = useCallback((t: string) => setTranscricao(t), [])
  const g = useTranscricao(aoTexto, { medicoId: medicoId || undefined })

  // ── Escuta ──
  const pararDemo = useRef<(() => void) | null>(null)
  const [ouvindoDemo, setOuvindoDemo] = useState(false), [pausaDemo, setPausaDemo] = useState(false)
  useEffect(() => () => pararDemo.current?.(), [])
  const ouvindo = demo ? ouvindoDemo : g.gravando
  const pausado = demo ? pausaDemo : g.gravandoPausado
  useEffect(() => {
    if (estado !== 'ouvindo' || !ouvindo || pausado) return
    const t = setInterval(() => setSegundos(s => s + 1), 1000)
    return () => clearInterval(t)
  }, [estado, ouvindo, pausado])
  const nivelAtual = useRef(0); nivelAtual.current = g.nivel
  const nivel = useCallback(() => nivelAtual.current, [])

  // Rascunho sendo criado agora: salvar e assinar esperam por ele em vez de criar outro.
  // `rodada` muda quando a tela troca de consulta; o que chegar da anterior não entra na nova.
  const criando = useRef<Promise<string | null> | null>(null), rodada = useRef(0)
  const zerar = () => {
    rodada.current++; criando.current = null; setSalvando(false)
    g.limpar(); pararDemo.current?.(); pararDemo.current = null; setOuvindoDemo(false); setPausaDemo(false)
    setTranscricao(''); setProntuario(null); setConsultaId(null); setAssinatura(null); setAssinadoEm(null); setDono(null)
    setSegundos(0); setGravada(false); setErroMsg(''); setEditado(false); setFalhou(''); setProntas(null); auditada.current = false
  }
  const simular = () => { pararDemo.current?.(); pararDemo.current = simularTranscricaoDemo(setTranscricao) }

  const iniciar = async () => {
    zerar(); setEstado('ouvindo')
    if (demo) { setOuvindoDemo(true); simular(); return }
    await g.iniciarGravacao()
  }
  const pausar = () => { if (demo) setPausaDemo(p => !p); else g.pausarGravacao() }

  /** Encerra e escreve. O texto que chegou até aqui nunca é jogado fora. */
  const parar = async () => {
    setEstado('escrevendo'); setProntas(null)
    if (demo) {
      pararDemo.current?.(); pararDemo.current = null; setOuvindoDemo(false); setPausaDemo(false)
      const texto = transcricao.trim().length > 10 ? transcricao : FALAS_DEMO.join('\n')
      setTranscricao(texto); return gerar(texto, true)
    }
    const final = await g.pararGravacao()
    if (final && final.trim().length > 10) return gerar(final, true)
    if (final?.trim()) setTranscricao(final)
    setErroMsg('Não deu para ouvir a gravação. Tente de novo com o microfone mais perto ou escreva o relato.'); setEstado('erro')
  }
  /** Sai da gravação sem gerar nada (quem chama confirma antes). */
  const desistir = async () => {
    if (!demo && g.gravando) await g.pararGravacao().catch(() => '')
    zerar(); setEstado('inicio')
  }

  // ── Escrita ──
  const partes = modelo?.secoes?.length && !modelo.secoes.every(s => s.soap) ? modelo.secoes.map(s => s.titulo) : PARTES.map(p => p.titulo)
  const gerar = async (texto: string, daGravacao = false) => {
    if (!texto.trim()) return
    setEstado('escrevendo'); setErroMsg(''); setProntas(null); setTranscricao(texto); setGravada(daGravacao)
    try {
      let p: Prontuario
      if (demo) { await new Promise(r => setTimeout(r, 2400)); p = prontuarioDemo(texto) }
      else {
        const r = await fetch('/api/estruturar', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transcricao: texto, origem: daGravacao ? 'gravado' : 'digitado', ao_vivo: daGravacao && lerAoVivo(), especialidade: especialidade || '', ...(modelo ? { modelo: modeloParaRequisicao(modelo) } : {}) }),
        })
        const d = await r.json().catch(() => null)
        if (!d?.prontuario) throw new Error(d?.error || 'A IA não respondeu. Tente de novo em instantes.')
        p = d.prontuario
      }
      setProntuario(p); setEditado(false)
      setProntas(Array.isArray(p.secoes) && p.secoes.length === partes.length ? p.secoes.map(s => temConteudo(s.conteudo)) : PARTES.map(x => temConteudo(p[x.campo])))
      const salvo = guarda ? criar(p, texto, daGravacao) : null
      await new Promise(r => setTimeout(r, 900))   // tempo de ver as partes prontas
      setEstado('pronto')
      await salvo
    } catch (e: any) { setErroMsg(e?.message || 'Não foi possível gerar o prontuário. Tente de novo.'); setEstado('erro') }
  }
  /** Sem a IA: o próprio relato vira o rascunho. */
  const usarTexto = async (texto: string) => {
    const t = texto.trim()
    if (!t) return
    const p: Prontuario = { subjetivo: t, objetivo: '', avaliacao: '', plano: '', cids: [] }
    setTranscricao(t); setProntuario(p); setEstado('pronto'); setErroMsg(''); setEditado(false)
    if (guarda) await criar(p, t, gravada)
  }

  // ── Rascunho ──
  const auditada = useRef(false)
  const criar = (p: Prontuario, texto: string, daGravacao: boolean): Promise<string | null> => {
    if (criando.current) return criando.current
    const pedido = gravarNovo(p, texto, daGravacao).finally(() => { if (criando.current === pedido) criando.current = null })
    criando.current = pedido
    return pedido
  }
  const gravarNovo = async (p: Prontuario, texto: string, daGravacao: boolean): Promise<string | null> => {
    if (demo) { setConsultaId('demo-consulta'); setAssinatura('rascunho'); avisoDemo('Prontuário de exemplo. Na demonstração, nada é gravado.'); return 'demo-consulta' }
    if (!medicoId) return null
    const minha = rodada.current
    setSalvando(true)
    try {
      const r = await fetch('/api/consultas', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...p, ditos: undefined, medico_id: medicoId, transcricao: texto, paciente_id: pacienteId || null, ...camposConsentimento(daGravacao && autorizou) }),
      })
      const d = await r.json().catch(() => null)
      if (!d?.id) throw new Error(d?.error)
      if (rodada.current === minha) { setConsultaId(d.id); setAssinatura('rascunho'); setFalhou('') }
      registrarAcesso({ acao: 'editou', recurso: 'consulta', recursoId: d.id, pacienteId: pacienteId || null, detalhes: { criada: true } })
      return d.id
    } catch (e: any) {
      const m = e?.message && !/fetch/i.test(e.message) ? e.message : 'Confira a conexão.'
      if (rodada.current === minha) setFalhou(`O rascunho não foi salvo. ${m}`)
      return null
    } finally { if (rodada.current === minha) setSalvando(false) }
  }

  // Uma gravação de cada vez, na ordem: um salvamento atrasado não passa por cima do mais novo
  const fila = useRef<Promise<unknown>>(Promise.resolve())
  const enviar = (id: string, corpo: Record<string, unknown>) => {
    const p = fila.current.then(() => salvarProntuario(id, corpo))
    fila.current = p.catch(() => {})
    return p
  }
  const edicao = useRef(0)
  const mudar = (f: (p: Prontuario) => Prontuario) => { edicao.current++; setProntuario(p => p && f(p)); setEditado(true) }
  const editar = (campo: CampoSoap | 'receita', valor: string) => mudar(p => ({ ...p, [campo]: valor }))
  const editarSecao = (i: number, conteudo: string) => mudar(p => ({ ...p, secoes: (p.secoes || []).map((s, j) => j === i ? { ...s, conteudo } : s) }))

  /** Salva o que está na tela. Devolve o id da consulta, ou null se não deu. */
  const salvar = async (): Promise<string | null> => {
    if (!prontuario || !guarda) return null
    const versao = edicao.current
    let id = consultaId
    if (!id) {
      const emCurso = criando.current
      id = await (emCurso || criar(prontuario, transcricao, gravada))
      if (!id) return null
      // Quem acabou de criar já mandou o texto desta tela; quem esperou ainda manda as edições
      if (!emCurso) { if (edicao.current === versao) setEditado(false); return id }
    }
    if (!editado) return id
    setSalvando(true)
    try {
      await enviar(id, textoParaSalvar(prontuario))
      if (edicao.current === versao) setEditado(false)
      setFalhou('')
      if (!auditada.current) { auditada.current = true; registrarAcesso({ acao: 'editou', recurso: 'consulta', recursoId: id, pacienteId: pacienteId || null }) }
      return id
    } catch (e: any) { setFalhou(e.message); return null }
    finally { setSalvando(false) }
  }
  // O rascunho se salva sozinho pouco depois da última tecla (e ao sair da tela)
  const salvarAgora = useRef(salvar); salvarAgora.current = salvar
  const pendente = editado && !!consultaId && assinatura === 'rascunho' && !assinando
  useEffect(() => {
    if (!pendente) return
    const t = setTimeout(() => { salvarAgora.current() }, 1200)
    return () => clearTimeout(t)
  }, [pendente, prontuario])
  const sair = useRef<() => void>(() => {})
  sair.current = () => {
    if (!pendente && !(editado && criando.current)) return
    salvarAgora.current().then(id => { if (!id) notificar('As últimas mudanças do prontuário não foram salvas. Abra a consulta e confira.', 'erro') })
  }
  useEffect(() => () => sair.current(), [])

  const assinar = async (): Promise<boolean> => {
    if (!prontuario || assinando) return false
    setAssinando(true)
    try {
      const id = consultaId || await criar(prontuario, transcricao, gravada)
      if (!id) { notificar('O prontuário não foi salvo, então ainda não dá para assinar. Confira a conexão e tente de novo.', 'erro'); return false }
      const r = await enviar(id, { ...textoParaSalvar(prontuario), assinar: true })
      setAssinatura(r.assinatura); setAssinadoEm(r.assinado_em || new Date().toISOString()); setEditado(false); setFalhou('')
      registrarAcesso({ acao: 'editou', recurso: 'consulta', recursoId: id, pacienteId: pacienteId || null, detalhes: { assinou: true } })
      return true
    } catch (e: any) { notificar(e.message, 'erro'); return false }
    finally { setAssinando(false) }
  }

  /** Abre uma consulta já salva para revisar, pelo id ou com a linha já carregada (o banco só devolve o que a pessoa pode ver). */
  const abrir = useCallback(async (alvo: string | Record<string, any>): Promise<any | null> => {
    const data = typeof alvo !== 'string' ? alvo : demo ? consultasDoDemo().find(c => c.id === alvo) || null
      : (await supabase.from('consultas').select('*').eq('id', alvo).maybeSingle()).data as any
    if (!data) return null
    rodada.current++; criando.current = null
    setProntuario(data); setTranscricao(data.transcricao || ''); setConsultaId(data.id); setDono(data.medico_id)
    setAssinatura(data.assinatura ?? null); setAssinadoEm(data.assinado_em || null); setEditado(false); setEstado('pronto')
    return data
  }, [demo])

  // ── Andamento guardado e aviso ao fechar ──
  useEffect(() => {
    if (!chave) return
    try {
      if (!transcricao && !prontuario) sessionStorage.removeItem(CHAVE(chave))
      else sessionStorage.setItem(CHAVE(chave), JSON.stringify({ transcricao, prontuario, consultaId, assinatura, assinadoEm, editado } satisfies Guardado))
    } catch {}
  }, [chave, transcricao, prontuario, consultaId, assinatura, assinadoEm, editado])
  const arriscado = !demo && (estado === 'ouvindo' || estado === 'escrevendo' || (guarda && estado === 'pronto' && !consultaId) || pendente)
  useEffect(() => {
    if (!arriscado) return
    const avisa = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', avisa)
    return () => window.removeEventListener('beforeunload', avisa)
  }, [arriscado])

  const frase = useMemo(() => g.parcial || lerConversa(transcricao).slice(-1)[0]?.texto || '', [g.parcial, transcricao])
  const etapa = g.fase === 'finalizando' ? 'Recebendo as últimas frases.' : g.fase === 'revisando' ? 'Ouvindo o áudio inteiro de novo para não perder nada.'
    : g.fase === 'identificando' ? 'Separando quem falou o quê.' : 'Lendo a conversa e organizando cada parte. Leva alguns segundos.'
  const medicoDaConsulta = dono || medicoId || null

  return {
    rodada: rodada.current,   // muda só quando troca a consulta (serve de `key`; o id aparece no meio, ao salvar)
    estado, transcricao, prontuario, consultaId, assinatura, assinadoEm, segundos, gravada, erroMsg, autorizou, setAutorizou, editado, salvando, falhou, assinando, partes, prontas, etapa, medicoDaConsulta,
    escuta: { ouvindo, pausado, segundos, nivel: demo ? undefined : nivel, erro: demo ? null : g.erro, vozBaixa: g.vozBaixa, conexao: g.conexao, frase: frase.length > 180 ? '… ' + frase.slice(-180).replace(/^\S*\s/, '') : frase },
    /** Pode mexer no texto: rascunho, ou registro antigo. Assinado, não. */
    editavel: assinatura !== 'assinado',
    podeAssinar: podeAssinar(medicoDaConsulta),
    iniciar, pausar, parar, desistir, gerar, usarTexto, editar, editarSecao, salvar, assinar, abrir,
    recomecar: () => { zerar(); setAutorizou(false); setEstado('inicio') },
  }
}
export type Consulta = ReturnType<typeof useConsulta>
