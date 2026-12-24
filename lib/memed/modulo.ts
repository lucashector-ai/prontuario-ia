/**
 * O módulo de receita da Memed no navegador. O script entra UMA vez por página e os avisos são
 * ligados UMA vez (regra da Memed). Sem 'use client': a rota do servidor usa `dataMemed`. Trocar de paciente é só mandar o novo paciente: antes cada
 * abertura ligava avisos novos e a receita de uma pessoa era salva também na ficha da anterior.
 */
import { log } from '@/lib/logger'
import type { ItemReceita } from '@/lib/consulta/ditos'

const SCRIPT = process.env.NEXT_PUBLIC_MEMED_SCRIPT_URL || 'https://integrations.memed.com.br/modulos/plataforma.sinapse-prescricao/build/sinapse-prescricao.min.js'
const ID_SCRIPT = 'memed-prescricao-script', MODULO = 'plataforma.prescricao', ESPERA = 30000

declare global { interface Window { MdSinapsePrescricao?: any; MdHub?: any } }

export interface PacienteMemed {
  /** ID externo do paciente (UUID do Clinical 360) */
  id: string
  nome: string
  cpf?: string | null
  data_nascimento?: string | null  // AAAA-MM-DD
  sexo?: string | null
  telefone?: string | null
  email?: string | null
  endereco?: string | null
  cidade?: string | null
}
type Abertura = { paciente: PacienteMemed; aoGerar?: (dados: any) => void; aoFechar?: () => void }

export class ErroMemed extends Error {}

let atual: Abertura | null = null          // de quem é a receita que está na tela
let medicoCarregado: string | null = null
let pronto: Promise<void> | null = null
let enviados = new Set<string>()           // remédios já levados para este paciente: reabrir não repete

/** DD/MM/AAAA sem passar por fuso: "1990-05-15" não pode virar dia 14. */
export function dataMemed(iso?: string | null) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '')
  return m ? `${m[3]}/${m[2]}/${m[1]}` : undefined
}
/** Só o que está no cadastro: o que falta não vai, e a Memed pede ao médico. */
export function pacienteParaMemed(p: PacienteMemed) {
  const cpf = (p.cpf || '').replace(/\D/g, ''), telefone = (p.telefone || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '')
  const letra = (p.sexo || '').trim()[0]?.toUpperCase()
  const sexo = letra === 'F' ? 'Feminino' : letra === 'M' ? 'Masculino' : undefined
  const tudo = { idExterno: p.id, nome: p.nome, sexo, cpf: cpf.length === 11 ? cpf : undefined, data_nascimento: dataMemed(p.data_nascimento), telefone, email: p.email, endereco: p.endereco, cidade: p.cidade }
  return Object.fromEntries(Object.entries(tudo).filter(([, v]) => v)) as Record<string, string>
}
/** CPF e nascimento são obrigatórios na receita desde 13/02/2026 (RDC 1.000/25). */
export function faltaNoCadastro(p: PacienteMemed) {
  const d = pacienteParaMemed(p)
  return [!d.cpf && 'CPF', !d.data_nascimento && 'data de nascimento'].filter(Boolean) as string[]
}

const html = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

function ligarAvisos() {
  const hub = window.MdHub
  hub.event.add('prescricaoImpressa', (dados: any) => {
    const de = dados?.prescricao?.paciente?.external_id
    // A receita só entra na ficha de quem está aberto agora
    if (!atual || (de && String(de) !== atual.paciente.id)) { log.error('[Memed] receita de outro paciente, não foi guardada na ficha aberta'); return }
    enviados = new Set()
    atual.aoGerar?.(dados)
  })
  // Vem o número da receita ou { prescricao: { id, prescriptionUuid } }
  hub.event.add('prescricaoExcluida', (dados: any) => {
    const obj = typeof dados === 'object' && dados ? dados.prescricao || dados : { id: dados }
    const numero = obj.id ? String(obj.id) : null, uuid = obj.prescriptionUuid || null
    if (!numero && !uuid) return
    fetch('/api/prescricoes/excluir', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prescricao_id_memed: uuid, prescricao_id_numerico: numero, dados_memed: dados }),
    }).then(r => { if (!r.ok) throw new Error('excluir ' + r.status) }).catch(e => log.error('[Memed] receita excluída não foi marcada:', e))
  })
  hub.event.add('core:moduleHide', (m: any) => {
    if ((m?.moduleName || m?.name) !== MODULO) return
    atual?.aoFechar?.()
  })
}

let desistir = () => {}
function carregar(token: string): Promise<void> {
  return pronto ||= new Promise<void>((ok, falha) => {
    const s = document.createElement('script')
    s.id = ID_SCRIPT; s.src = SCRIPT; s.async = true
    s.setAttribute('data-token', token)
    const olhar = setInterval(() => {
      if (!window.MdSinapsePrescricao?.event?.add) return
      clearInterval(olhar)
      let ligado = false
      window.MdSinapsePrescricao.event.add('core:moduleInit', (m: any) => {
        if (m?.name !== MODULO || ligado) return
        ligado = true; ligarAvisos(); ok()
      })
    }, 50)
    desistir = () => { clearInterval(olhar); s.remove(); pronto = null; medicoCarregado = null }
    s.onerror = () => { desistir(); falha(new ErroMemed('Não foi possível abrir a receita Memed agora. Tente de novo em instantes. Se continuar, fale com o suporte.')) }
    document.body.appendChild(s)
  })
}

const comPrazo = (p: Promise<void>) => {
  let t: ReturnType<typeof setTimeout>
  return Promise.race([p, new Promise<never>((_, falha) => { t = setTimeout(() => {
    // O script nem chegou: dá para tentar do zero. Se chegou e travou, só com a página nova (ele não pode entrar duas vezes)
    const chegou = !!window.MdSinapsePrescricao
    if (!chegou) desistir()
    falha(new ErroMemed(chegou ? 'A receita Memed demorou demais para abrir. Atualize a página e abra de novo.' : 'A receita Memed demorou demais para abrir. Feche e abra de novo.'))
  }, ESPERA) })]).finally(() => clearTimeout(t))
}

/**
 * Abre a receita com o paciente e, se houver, os remédios ditos na consulta. Não emite nada:
 * conferir, assinar e emitir é do médico, dentro da Memed. `desistiu` = a tela fechou no caminho.
 * Devolve true quando a Memed ainda guarda remédios de uma versão anterior do texto.
 */
export async function abrirMemed(p: Abertura & { medicoId: string; token: string; itens?: ItemReceita[]; desistiu?: () => boolean; aoIrComoTexto?: (nomes: string[]) => void }): Promise<boolean> {
  // Trocar o médico com o módulo carregado misturaria os cadastros: só com a página nova
  if (medicoCarregado && medicoCarregado !== p.medicoId) throw new ErroMemed('A Memed está aberta para outro médico. Atualize a página e abra de novo.')
  medicoCarregado = p.medicoId
  await comPrazo(carregar(p.token))
  if (p.desistiu?.()) return false
  if (atual?.paciente.id !== p.paciente.id) enviados = new Set()
  const hub = window.MdHub, esta: Abertura = { paciente: p.paciente, aoGerar: p.aoGerar, aoFechar: p.aoFechar }
  atual = null   // até a Memed trocar de paciente, nenhum aviso entra na ficha errada
  await hub.command.send(MODULO, 'setPaciente', pacienteParaMemed(p.paciente))
  if (p.desistiu?.()) return false
  atual = esta
  const chaveDe = (i: ItemReceita) => [i.nome, i.posologia, i.memedId || ''].join('|')
  const antes = enviados.size, novos = (p.itens || []).filter(i => !enviados.has(chaveDe(i))).length
  const comoTexto: string[] = []
  for (const i of p.itens || []) {
    const chave = chaveDe(i)
    if (enviados.has(chave)) continue
    const posologia = i.posologia ? `<p>${html(i.posologia)}</p>` : ''
    const doCatalogo = !!i.memedId && await hub.command.send(MODULO, 'addItem', { id: i.memedId, posologia }).then(() => true, (e: unknown) => { log.warn('[Memed] item do catálogo recusado:', e); comoTexto.push(i.nome); return false })
    if (!doCatalogo) await hub.command.send(MODULO, 'addItem', { nome: i.nome, posologia })
    enviados.add(chave)
  }
  if (p.desistiu?.()) return false
  await hub.module.show(MODULO)
  if (comoTexto.length) p.aoIrComoTexto?.(comoTexto)
  return antes > 0 && novos > 0
}

/** Esconde a Memed. O paciente continua marcado: uma receita que chegue atrasada ainda vai para a ficha certa. */
export function fecharMemed() {
  if (atual) atual.aoFechar = undefined
  try { window.MdHub?.module?.hide(MODULO) } catch (e) { log.error('[Memed] não fechou:', e) }
}

/** Sair da conta limpa o que a Memed guarda neste computador (obrigatório em máquina compartilhada). */
export function sairDaMemed() {
  if (typeof window === 'undefined' || !pronto) return
  atual = null
  try { saida = Promise.resolve(window.MdHub?.command?.send('plataforma.sdk', 'logout')).then(() => {}, () => {}) } catch { saida = Promise.resolve() }
}
let saida: Promise<void> | null = null

/**
 * Leva para o login depois de sair. Se a Memed foi usada, abre a página do zero: o módulo dela fica preso
 * ao médico anterior até a página recarregar, e a próxima pessoa não conseguiria receitar.
 */
export async function irDepoisDeSair(destino: string, navegar: (d: string) => void, jaRecarrega = false) {
  if (!saida) { navegar(destino); return }
  await Promise.race([saida, new Promise(ok => setTimeout(ok, 800))])
  if (jaRecarrega) navegar(destino)   // quem chama já abre a página do zero (e sem deixar a tela vencida no Voltar)
  else window.location.assign(destino)
}
