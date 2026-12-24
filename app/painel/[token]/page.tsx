'use client'
/**
 * Painel da TV da sala de espera. Abre pelo link secreto do setor (Minha clínica →
 * Atendimento) numa Smart TV, Chromecast ou mini PC — sem login.
 *
 * A cada chamada nova: destaque na tela, som de aviso e voz ("Senha A 23, Maria Silva.
 * Consultório 3"). Navegadores só tocam som depois de um toque na tela, por isso o
 * botão "Ativar som" na primeira vez.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { LogoAzul, TelaAzul, TituloAzul } from '@/components/azul'
import { Info, Maximize, Ticket, Volume2, WifiOff } from '@/components/icones'
import { boasVindas } from '@/components/sala/regras'
import { carregarPainel, type Chamada, type DadosPainel } from '@/lib/atendimento/cliente'
import { fraseChamada, nomeMinimo } from '@/lib/atendimento/comum'
import { ehDemo } from '@/lib/demo'

const INTERVALO_MS = 2500
const VEZES_FALADA = 2
const hora = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** Só para conferir a tela: /painel/demo?demo=1&chamada=1 mostra uma chamada de exemplo, e &chamada=0, a tela sem chamada. */
function comExemplo(d: DadosPainel): DadosPainel {
  const q = ehDemo() ? new URLSearchParams(window.location.search).get('chamada') : null
  if (q !== '0' && q !== '1') return d
  if (q === '0') return { ...d, chamadas: [] }
  const ha = (min: number) => new Date(Date.now() - min * 60000).toISOString()
  const c = (id: string, senha: string, nome_exibicao: string, local: string, min: number) => ({ id, senha, nome_exibicao, local, criado_em: ha(min) }) as Chamada
  return { ...d, chamadas: [c('ex1', 'A014', 'Mariana Costa', 'Consultório 2', 0), c('ex2', 'P006', 'Paulo Henrique', 'Consultório 1', 6), c('ex3', 'A013', 'Rita Moraes', 'Triagem', 11), c('ex4', 'A012', 'João Batista', 'Consultório 2', 19)] }
}

export default function PainelPage({ params }: { params: { token: string } }) {
  const [dados, setDados] = useState<DadosPainel | null>(null)
  const [naoExiste, setNaoExiste] = useState(false)
  const [offline, setOffline] = useState(false)
  const [som, setSom] = useState(false)
  const [destaque, setDestaque] = useState(false)
  const [relogio, setRelogio] = useState(() => new Date())
  const ultimaVista = useRef<string | null>(null)
  const primeiraCarga = useRef(true)
  const fila = useRef<Chamada[]>([])
  const falando = useRef(false)
  const somRef = useRef(false)
  const vozRef = useRef(true)
  const audio = useRef<AudioContext | null>(null)

  // ── Som e voz ──────────────────────────────────────────────────────────────
  const tocarAviso = useCallback(() => new Promise<void>(resolve => {
    const ctx = audio.current
    if (!ctx) return resolve()
    const nota = (freq: number, inicio: number, dur: number) => {
      const o = ctx.createOscillator(); const g = ctx.createGain()
      o.type = 'sine'; o.frequency.value = freq
      g.gain.setValueAtTime(0.0001, ctx.currentTime + inicio)
      g.gain.exponentialRampToValueAtTime(0.35, ctx.currentTime + inicio + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + inicio + dur)
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + inicio); o.stop(ctx.currentTime + inicio + dur + 0.05)
    }
    nota(880, 0, 0.55); nota(660, 0.45, 0.8)
    setTimeout(resolve, 1300)
  }), [])

  const falar = useCallback((texto: string) => new Promise<void>(resolve => {
    if (!('speechSynthesis' in window)) return resolve()
    const u = new SpeechSynthesisUtterance(texto)
    const vozes = window.speechSynthesis.getVoices()
    const pt = vozes.find(v => v.lang === 'pt-BR' && /Google|Luciana|Francisca|Maria/i.test(v.name)) || vozes.find(v => v.lang?.startsWith('pt'))
    if (pt) u.voice = pt
    u.lang = 'pt-BR'; u.rate = 0.92
    const fim = setTimeout(resolve, 9000)
    u.onend = () => { clearTimeout(fim); resolve() }
    u.onerror = () => { clearTimeout(fim); resolve() }
    window.speechSynthesis.cancel()   // nada acumulado na fila de voz do navegador
    window.speechSynthesis.speak(u)
  }), [])

  const anunciarFila = useCallback(async () => {
    if (falando.current) return
    falando.current = true
    while (fila.current.length) {
      const c = fila.current.shift()!
      setDestaque(true)
      if (somRef.current) {
        await tocarAviso()
        // Fala exatamente 2 vezes e para
        if (vozRef.current) for (let i = 0; i < VEZES_FALADA; i++) { if (i) await new Promise(r => setTimeout(r, 700)); await falar(fraseChamada(c)) }
      } else {
        await new Promise(r => setTimeout(r, 4000))
      }
      setDestaque(false)
      await new Promise(r => setTimeout(r, 600))
    }
    falando.current = false
  }, [falar, tocarAviso])

  const ativarSom = async () => {
    try {
      audio.current = audio.current || new (window.AudioContext || (window as any).webkitAudioContext)()
      await audio.current.resume()
      window.speechSynthesis?.getVoices()
      somRef.current = true; setSom(true)
      await tocarAviso()
    } catch {}
    telaCheia()
  }
  const telaCheia = () => { document.documentElement.requestFullscreen?.().catch(() => {}) }

  // ── Busca as chamadas ──────────────────────────────────────────────────────
  useEffect(() => {
    let vivo = true
    const buscar = async () => {
      try {
        const bruto = await carregarPainel(params.token)
        const d = bruto && comExemplo(bruto)
        if (!vivo) return
        setOffline(false)
        if (!d) { setNaoExiste(true); return }
        setNaoExiste(false)
        vozRef.current = d.setor.voz
        // Chamadas novas desde a última vista (na ordem em que aconteceram)
        const ids = d.chamadas.map(c => c.id)
        if (!primeiraCarga.current && d.chamadas.length && d.chamadas[0].id !== ultimaVista.current) {
          const ate = ultimaVista.current ? ids.indexOf(ultimaVista.current) : -1
          const novas = (ate === -1 ? d.chamadas.slice(0, 1) : d.chamadas.slice(0, ate)).reverse()
          // Várias chamadas de uma vez (ex.: TV voltando da queda de internet): anuncia só a mais recente
          fila.current = novas.slice(-1)
          anunciarFila()
        }
        ultimaVista.current = d.chamadas[0]?.id || ultimaVista.current
        primeiraCarga.current = false
        setDados(d)
      } catch { if (vivo) setOffline(true) }
    }
    buscar()
    const t = setInterval(buscar, INTERVALO_MS)
    const onStorage = (e: StorageEvent) => { if (e.key?.startsWith('c360-demo-fila')) buscar() }
    window.addEventListener('storage', onStorage)
    return () => { vivo = false; clearInterval(t); window.removeEventListener('storage', onStorage) }
  }, [params.token, anunciarFila])

  // Relógio, tela sempre acesa e cursor escondido
  useEffect(() => {
    const t = setInterval(() => setRelogio(new Date()), 15000)
    let lock: any = null
    const pedir = async () => { try { lock = await (navigator as any).wakeLock?.request('screen') } catch {} }
    pedir()
    const vis = () => { if (document.visibilityState === 'visible') pedir() }
    document.addEventListener('visibilitychange', vis)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); lock?.release?.() }
  }, [])

  if (naoExiste) return (
    <TelaAzul><TituloAzul apoio="O link mudou ou foi desativado. Confira em Configurações, Clínica, Recepção se a TV está ligada e copie o link novo.">Painel não encontrado</TituloAzul></TelaAzul>
  )

  // A última chamada fica em destaque por até 15 min; depois vai para a lista e a tela volta às boas-vindas
  const ultima = dados?.chamadas[0]
  const recente = !!ultima && (!(ultima as any).criado_em || relogio.getTime() - new Date((ultima as any).criado_em).getTime() < 15 * 60000)
  const atual = recente ? ultima : undefined
  const anteriores = dados?.chamadas.slice(recente ? 1 : 0, recente ? 6 : 5) || []
  // Na tela, só o primeiro nome e a inicial; sem nome (configuração "só senha"), a senha vira o destaque
  const nome = nomeMinimo(atual?.nome_exibicao)
  const grande = nome || atual?.senha || ''
  const avisos = dados?.avisos || []
  const dia = relogio.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="tv" style={{ cursor: som ? 'none' : 'auto' }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <main className="tv-agora az" data-chamando={destaque || undefined}>
        <header>
          <span>{atual ? 'Agora' : dados?.setor.nome}</span>
          <span className="tv-clinica">
            {atual && dados?.clinica.nome}
            {dados?.clinica.logo_url && <img src={dados.clinica.logo_url} alt={atual ? '' : dados.clinica.nome || ''} />}
          </span>
        </header>

        <div className="tv-centro" aria-live="assertive">
          {atual ? (
            <div key={atual.id} className="az-entra">
              <h1 style={{ ['--letras' as any]: Math.max(6, grande.length) }}>{grande}</h1>
              <p>{atual.local}</p>
            </div>
          ) : dados && (
            <div>
              <h1 aria-hidden className="tv-hora">{hora(relogio)}</h1>
              <p>{boasVindas(dados.clinica.nome)}</p>
              <small>{dia.charAt(0).toUpperCase() + dia.slice(1)}</small>
            </div>
          )}
        </div>

        {atual?.senha && nome && <div className="tv-senha"><Ticket aria-hidden />Senha {atual.senha}</div>}
        {avisos.length > 0 && <div className="tv-aviso" role="status"><Info aria-hidden /><span>{avisos[Math.floor(relogio.getTime() / 15000) % avisos.length]}</span></div>}
      </main>

      <aside>
        <h2>Últimas chamadas</h2>
        <ul>
          {anteriores.map(c => {
            const n = nomeMinimo(c.nome_exibicao)
            return <li key={c.id}><b>{n || c.senha}{n && c.senha && <span>{c.senha}</span>}</b><span>{c.local}</span></li>
          })}
          {!!dados && !anteriores.length && !atual && <li><span>As chamadas aparecem aqui.</span></li>}
        </ul>
        <div className="tv-pe">
          {offline && <p className="tv-rede" role="status"><WifiOff aria-hidden />Sem internet. Reconectando.</p>}
          {/* O navegador só toca som depois de um toque na tela */}
          {!som && <button type="button" onClick={ativarSom}><Volume2 aria-hidden />Ativar som e tela cheia</button>}
          <p>{dados?.setor.mensagem || 'Aguarde a chamada. Pacientes prioritários são atendidos conforme a lei.'}</p>
          <div>
            <LogoAzul />
            {som && <button type="button" className="tv-cheia" onClick={telaCheia} title="Tela cheia" aria-label="Tela cheia"><Maximize size={18} /></button>}
            {atual && <time>{hora(relogio)}</time>}
          </div>
        </div>
      </aside>
    </div>
  )
}

// Medidas em vw: a TV pode ter 1280, 1920 ou 3840 de largura
const CSS = `
.tv { position: fixed; inset: 0; display: flex; background: var(--noite); color: #fff; line-height: 1.3; overflow: hidden; --max: 8.6vw; --largura: 57vw; }
.tv-agora.az { flex: 2.05 1 0; min-width: 0; min-height: 0; padding: 3.2vw 3.3vw; transition: background-color .4s; }
.tv-agora header { display: flex; justify-content: space-between; align-items: center; gap: 2vw; font-size: clamp(16px, 1.65vw, 64px); min-height: 3vw; }
.tv-clinica { display: flex; align-items: center; gap: 1vw; min-width: 0; font-size: clamp(14px, 1.25vw, 48px); text-align: right; }
.tv-clinica img { height: 3vw; min-height: 30px; max-width: 12vw; object-fit: contain; background: #fff; border-radius: .6vw; padding: .3vw; box-sizing: border-box; }
.tv-centro { margin: auto 0; }
.tv h1 { margin: 0; font-size: min(var(--max), calc(var(--largura) / (var(--letras) * .54))); line-height: 1; letter-spacing: -.055em; font-weight: 500; white-space: nowrap; font-variant-numeric: tabular-nums; }
.tv .tv-hora { font-size: 17vw; }
.tv-centro p { margin: 1vw 0 0; font-size: clamp(22px, 3vw, 120px); letter-spacing: -.035em; line-height: 1.15; text-wrap: balance; }
.tv-centro small { display: block; margin-top: 1vw; font-size: clamp(15px, 1.4vw, 54px); }
.tv-senha { display: flex; align-items: center; gap: .8vw; font-size: clamp(20px, 2vw, 78px); font-variant-numeric: tabular-nums; }
.tv-senha svg { width: 1.2em; height: 1.2em; }
.tv-aviso { display: flex; align-items: center; gap: 1vw; margin-top: 2vw; padding: 1.1vw 1.4vw; border-radius: 1vw; background: #fff; color: var(--tinta); font-size: clamp(16px, 1.45vw, 56px); font-weight: 500; }
.tv-aviso svg { flex: none; width: 1.3em; height: 1.3em; color: var(--azul); }
.tv-agora::after { content: ''; position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; }
.tv-agora[data-chamando]::after { animation: tv-chama 1.4s ease-in-out infinite; }
@keyframes tv-chama { 50% { opacity: .13; } }
.tv aside { flex: 1 1 0; min-width: 0; padding: 3.2vw 2.3vw; box-sizing: border-box; display: flex; flex-direction: column; }
.tv h2 { margin: 0; font-size: clamp(16px, 1.65vw, 64px); font-weight: 400; color: var(--noite-texto); min-height: 3vw; }
.tv ul { list-style: none; margin: .6vw 0 0; padding: 0; min-height: 0; overflow: hidden; }
.tv li { display: flex; align-items: baseline; justify-content: space-between; gap: 1vw; padding: 1.15vw 0; border-bottom: 1px solid rgba(255,255,255,.09); }
.tv li b { min-width: 0; font-size: clamp(18px, 1.75vw, 68px); font-weight: 500; letter-spacing: -.03em; white-space: nowrap; }
.tv li b span { margin-left: .5em; font-size: .58em; font-weight: 400; letter-spacing: 0; font-variant-numeric: tabular-nums; }
.tv li span { font-size: clamp(14px, 1.05vw, 42px); color: var(--noite-texto); }
.tv li > span { text-align: right; }
.tv li:only-child:not(:has(b)) { border: 0; }
.tv-pe { margin-top: auto; padding-top: 1.6vw; display: grid; gap: 1.2vw; }
.tv-pe p { margin: 0; font-size: clamp(13px, .95vw, 38px); line-height: 1.45; color: var(--noite-texto); }
.tv-pe .tv-rede { display: flex; align-items: center; gap: .6em; color: #fff; font-weight: 500; }
.tv-pe button { justify-self: start; display: flex; align-items: center; gap: .6em; min-height: 44px; padding: .5em 1.1em; border: 0; border-radius: 12px; background: #fff; color: var(--tinta); font: inherit; font-size: clamp(14px, .95vw, 38px); font-weight: 500; cursor: pointer; }
.tv-pe button svg { width: 1.25em; height: 1.25em; } .tv-pe button:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
.tv-pe > div { display: flex; align-items: flex-end; justify-content: space-between; gap: 1vw; }
.tv-pe > div img { height: 1.4vw !important; min-height: 20px; }
.tv-pe .tv-cheia { margin-left: auto; min-height: 0; padding: 6px; background: none; color: var(--noite-texto); }
.tv time { font-size: clamp(22px, 1.8vw, 70px); letter-spacing: -.03em; line-height: 1; font-variant-numeric: tabular-nums; }
@media (max-aspect-ratio: 1/1) {
  .tv { flex-direction: column; --max: 13vw; --largura: 88vw; }
  .tv-agora.az { flex: 1.5 1 0; padding: 5vw; } .tv aside { padding: 5vw; }
  .tv .tv-hora { font-size: 27vw; } .tv-agora header, .tv h2 { font-size: 2.8vw; } .tv-clinica, .tv-centro small { font-size: 2.4vw; } .tv time { font-size: 3vw; }
  .tv-centro p { font-size: 5.4vw; } .tv-senha { font-size: 3.4vw; } .tv li b { font-size: 3.6vw; } .tv li span { font-size: 2.4vw; }
  .tv li b span { font-size: .6em; } .tv-aviso { font-size: 2.6vw; border-radius: 14px; padding: 2vw; } .tv-pe p { font-size: max(13px, 1.9vw); }
}
@media (prefers-reduced-motion: reduce) { .tv-agora[data-chamando]::after { animation: none; opacity: .1; } }
`
