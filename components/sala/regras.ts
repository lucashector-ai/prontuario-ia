/** Textos e regras da sala de vídeo, da TV e do totem (sem tela, para poder testar). */

export const primeiroNome = (nome?: string | null) => String(nome || '').trim().split(/\s+/)[0] || ''

/** "Dr. Lucas Hahn" → "o Dr. Lucas"; "Helena Duarte" → "Helena" (sem o título não dá para saber o artigo). */
export function medicoCurto(nome?: string | null): string {
  const n = String(nome || '').trim()
  const t = /^(dra?)\.?\s+(\S+)/i.exec(n)
  if (!t) return primeiroNome(n)
  const dra = t[1].toLowerCase() === 'dra'
  return `${dra ? 'a Dra.' : 'o Dr.'} ${t[2]}`
}

/** O arquivo chega do outro lado da chamada: só imagem ou PDF embutidos, nunca um endereço ou script. */
export const anexoSeguro = (url: unknown): url is string => typeof url === 'string' && /^(data:image\/|data:application\/pdf[;,]|blob:)/i.test(url)

const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Título da espera do paciente. Nunca fala de demora. */
export function tituloDaEspera(paciente?: string | null, medico?: string | null) {
  const p = primeiroNome(paciente), m = medicoCurto(medico)
  return `${p ? `Oi, ${p}.` : 'Oi.'} ${m ? `${maiuscula(m)} já vem.` : 'Já vamos começar.'}`
}

/** Título de quem atende, antes de abrir a sala. */
export function tituloAntesDeAbrir(paciente?: string | null, hora?: string | null) {
  const p = primeiroNome(paciente)
  if (p && hora) return `${p} entra às ${hora}`
  return p ? `Tudo pronto para atender ${p}?` : 'Tudo pronto para atender?'
}

/**
 * Aviso que o paciente manda ao médico pelo chat da sala quando autoriza a gravação.
 * A sala do médico reconhece este texto e registra a autorização junto com a consulta: não mude só de um lado.
 */
export const TEXTO_AUTORIZOU = 'Autorizei a gravação desta consulta para gerar o prontuário.'

const deQuem = (medico?: string | null) => {
  const m = medicoCurto(medico)
  return m ? maiuscula(m) : 'A clínica'
}
export const textoConvite = (medico: string | null | undefined, link: string) =>
  `Olá! ${deQuem(medico)} convidou você para uma teleconsulta.\n\nAcesse pelo link (não precisa instalar nada):\n${link}`
export const textoSalaAberta = (paciente: string | null | undefined, medico: string | null | undefined, link: string) =>
  `Olá${primeiroNome(paciente) ? `, ${primeiroNome(paciente)}` : ''}! ${deQuem(medico)} já está na sala de vídeo.\n\nEntre pelo link (não precisa instalar nada):\n${link}`

/** "menos de 1 min", "3 min", "1 h 05" */
export function tempoCurto(segundos: number) {
  const m = Math.floor(segundos / 60)
  if (m < 1) return 'menos de 1 min'
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`
}

export const cronometro = (s: number) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0')

/**
 * O vídeo enche a tela quando o corte é pequeno. Tela compartilhada (mais larga que uma câmera comum)
 * e vídeo em pé numa tela deitada aparecem inteiros, com o azul em volta.
 */
export function ajusteDoVideo(video: { w: number; h: number }, caixa: { w: number; h: number }): 'cover' | 'contain' {
  if (!video.w || !video.h || !caixa.w || !caixa.h) return 'cover'
  if (video.w > 1280) return 'contain'
  const a = video.w / video.h, b = caixa.w / caixa.h
  return Math.min(a, b) / Math.max(a, b) >= 0.6 ? 'cover' : 'contain'
}

// ── Totem ────────────────────────────────────────────────────────────────────

/** Horário de agora em São Paulo, "HH:MM". */
export const horaSP = (d = new Date()) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })

/** Chegou mais de 2 horas antes do horário marcado ("HH:MM", mesmo dia). */
export function chegouCedo(horario: string, agora: string, limiteMin = 120) {
  const min = (h: string) => { const [a, b] = h.split(':').map(Number); return a * 60 + b }
  const dif = min(horario) - min(agora)
  return Number.isFinite(dif) && dif > limiteMin
}

/** "Bem-vindo à Clínica Bem Viver", "Bem-vindo ao Instituto do Coração"; nome de pessoa fica só "Bem-vindo". */
export function boasVindas(clinica?: string | null) {
  const n = String(clinica || '').trim()
  if (!n || /^dra?\.?\s/i.test(n)) return 'Bem-vindo'
  const masculino = /^(hospital|consult[óo]rio|instituto|centro|espa[çc]o|ambulat[óo]rio|laborat[óo]rio|grupo|n[úu]cleo|posto)(?=\s|$)/i.test(n)
  return `Bem-vindo ${masculino ? 'ao' : 'à'} ${n}`
}
