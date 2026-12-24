'use client'
/**
 * Em chamada: o vídeo de quem está do outro lado ocupa a tela, com o azul em volta. A sala esperando,
 * a conexão ruim e a chamada que caiu são estados desta mesma tela, porque os dois <video> precisam
 * continuar montados do começo ao fim (a chamada escreve direto neles).
 */
import { useEffect, useRef, useState } from 'react'
import { AcaoAzul, ControleDeChamada, LogoAzul, TituloAzul } from '@/components/azul'
import { CalendarCheck, Check, ClipboardList, Copy, MessageCircle, MessageSquare, Mic, MicOff, Phone, PhoneOff, ScreenShare, Video, VideoOff } from '@/components/icones'
import { ajusteDoVideo, cronometro, primeiroNome, tempoCurto, tituloDaEspera } from './regras'
import { INSIGHTS, PainelDaChamada, type PropsPainel } from './PainelDaChamada'
import { useControles } from './useControles'
import type { ConexaoSala, Insight } from './tipos'

type Props = {
  medico: boolean; demo: boolean; paciente?: string | null; nomeMedico?: string | null; hora: string | null; telefone?: string | null
  remotoRef: React.RefObject<HTMLVideoElement>; localRef: React.RefObject<HTMLVideoElement>
  conectado: boolean; remotoSemVideo: boolean; conexao: ConexaoSala; abertaEm: number | null; tempo: number; gravando: boolean
  micOn: boolean; camOn: boolean; compartilhando: boolean; naoLidas: number; linkCopiado: boolean
  onMic: () => void; onCam: () => void; onTela: () => void; onEncerrar: () => void; onCopiarLink: () => void
  onAvisar?: () => Promise<void>; onEntrarDeNovo: () => void
  avisosIA: (Insight & { id: string })[]
  painel: PropsPainel
}

export function Chamada(p: Props) {
  const outro = p.medico ? p.paciente || 'Paciente' : p.nomeMedico || 'Médico'
  const aba = p.painel.aba
  const emChamada = p.conectado && p.conexao === 'ok'
  const { visivel, ref: controles, mostrar } = useControles(emChamada)
  const palco = useRef<HTMLDivElement>(null)
  const [ajuste, setAjuste] = useState<'cover' | 'contain'>('cover')
  const [podeTela, setPodeTela] = useState(false)
  const [avisando, setAvisando] = useState(false)
  const [, tique] = useState(0)

  useEffect(() => { setPodeTela(p.demo || !!navigator.mediaDevices?.getDisplayMedia) }, [p.demo])
  useEffect(() => { if (p.conectado) return; const t = setInterval(() => tique(n => n + 1), 20000); return () => clearInterval(t) }, [p.conectado])
  // Mensagem nova traz os controles de volta, para o número aparecer
  useEffect(() => { if (p.naoLidas > 0) mostrar() }, [p.naoLidas, mostrar])

  const { remotoRef } = p
  useEffect(() => {
    const v = remotoRef.current, c = palco.current
    if (!v || !c) return
    const medir = () => setAjuste(ajusteDoVideo({ w: v.videoWidth, h: v.videoHeight }, { w: c.clientWidth, h: c.clientHeight }))
    v.addEventListener('resize', medir); v.addEventListener('loadedmetadata', medir)
    const ro = new ResizeObserver(medir); ro.observe(c)
    return () => { v.removeEventListener('resize', medir); v.removeEventListener('loadedmetadata', medir); ro.disconnect() }
  }, [remotoRef])

  const avisar = async () => { if (!p.onAvisar || avisando) return; setAvisando(true); await p.onAvisar(); setAvisando(false) }
  const abrir = (a: 'ia' | 'chat') => (aba === a ? p.painel.onFechar() : p.painel.onAba(a))
  const caiu = p.conectado && p.conexao === 'caiu'
  const comVideo = p.conectado && !caiu && !p.remotoSemVideo   // oscilando, a última imagem continua na tela
  const nomeGrande = p.conectado && !caiu && p.remotoSemVideo

  return (
    <div className="az sala">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="sala-palco" ref={palco} data-video={p.conectado || undefined}>
        <video ref={p.remotoRef} autoPlay playsInline className="sala-remoto" style={{ objectFit: ajuste, visibility: comVideo ? 'visible' : 'hidden' }} aria-label={`Vídeo de ${outro}`} />
        {p.demo && comVideo && <div className="sala-neutro">Vídeo de {p.medico ? primeiroNome(outro) : outro}</div>}

        {!p.conectado && (
          <div className="sala-texto">
            <LogoAzul />
            {p.medico ? (
              <div className="sala-centro">
                <p className="sala-linha" aria-live="polite">Sala aberta há {tempoCurto(p.abertaEm ? Math.floor((Date.now() - p.abertaEm) / 1000) : 0)}</p>
                <h1 className="sala-gigante">{p.paciente || 'Esperando o paciente'}</h1>
                <p className="sala-linha">{p.hora ? `Horário marcado: ${p.hora}. ` : ''}A chamada começa assim que {primeiroNome(p.paciente) || 'o paciente'} entrar.</p>
                <div className="sala-acoes">
                  {p.onAvisar && <AcaoAzul tom="branca" icone={MessageCircle} carregando={avisando} onClick={avisar}>{avisando ? 'Enviando' : 'Avisar no WhatsApp'}</AcaoAzul>}
                  <AcaoAzul tom={p.onAvisar ? 'translucida' : 'branca'} icone={p.linkCopiado ? Check : Copy} onClick={p.onCopiarLink}>{p.linkCopiado ? 'Link copiado' : 'Copiar o link'}</AcaoAzul>
                </div>
              </div>
            ) : (
              <div className="sala-centro">
                <TituloAzul largura="11em" apoio="Você já está na sala. Deixe esta página aberta: o vídeo aparece aqui.">{tituloDaEspera(p.paciente, p.nomeMedico)}</TituloAzul>
                {p.hora && <p className="sala-linha sala-hora"><CalendarCheck size={22} aria-hidden />Consulta às {p.hora}</p>}
              </div>
            )}
          </div>
        )}

        {nomeGrande && <div className="sala-texto"><div className="sala-centro"><h1 className="sala-gigante">{outro}</h1><p className="sala-linha">Sem vídeo no momento</p></div></div>}

        {caiu && (
          <div className="sala-texto" role="alert">
            <div className="sala-centro">
              <TituloAzul largura="11em" apoio={p.medico ? 'O que foi gravado continua nesta página. Não feche a janela.' : 'Confira a sua internet e entre de novo.'}>A chamada caiu</TituloAzul>
              <div className="sala-acoes">
                <AcaoAzul tom="branca" icone={Video} onClick={p.onEntrarDeNovo}>Entrar de novo</AcaoAzul>
                {p.telefone && <a className="az-acao az-translucida" href={`tel:${p.telefone.replace(/[^\d+]/g, '')}`}><Phone size={22} aria-hidden /><span>Ligar por telefone</span></a>}
              </div>
            </div>
          </div>
        )}

        <div className="sala-topo">
          {p.medico && p.gravando && <span className="sala-selo"><i className="sala-ponto" aria-hidden />Gravando</span>}
          {p.conectado && !caiu && <span className="sala-selo sala-some" data-oculto={!visivel || undefined}>{outro}<span role="timer" aria-live="off" className="sala-tempo">{cronometro(p.tempo)}</span></span>}
        </div>
        <div className="sala-faixa" role="status">{p.conectado && p.conexao === 'oscilando' ? <span>A conexão oscilou, reconectando</span> : p.compartilhando ? <span>Você está compartilhando a sua tela</span> : null}</div>

        <div className="sala-eu">
          {p.demo ? <div className="sala-eu-neutro">Você</div> : <video ref={p.localRef} autoPlay playsInline muted aria-label="Sua câmera" />}
          {!p.camOn && <div className="sala-eu-off"><VideoOff size={18} aria-hidden />Câmera desligada</div>}
        </div>

        {p.avisosIA.length > 0 && aba !== 'ia' && (
          <div className="sala-dicas" role="status">
            {p.avisosIA.map(t => { const c = INSIGHTS[t.tipo]; return <div key={t.id}><b style={{ color: c.cor }}><c.icon size={16} aria-hidden />{c.label}</b><span>{t.texto}</span></div> })}
          </div>
        )}

        <div className="sala-controles sala-some" ref={controles} data-oculto={!visivel || undefined} role="toolbar" aria-label="Controles da chamada">
          <ControleDeChamada icone={p.micOn ? Mic : MicOff} rotulo={p.micOn ? 'Desligar o microfone' : 'Ligar o microfone'} ligado={p.micOn} onClick={p.onMic} />
          <ControleDeChamada icone={p.camOn ? Video : VideoOff} rotulo={p.camOn ? 'Desligar a câmera' : 'Ligar a câmera'} ligado={p.camOn} onClick={p.onCam} />
          {podeTela && <ControleDeChamada icone={ScreenShare} rotulo={p.compartilhando ? 'Parar de compartilhar a tela' : 'Compartilhar a tela'} ligado={!p.compartilhando} onClick={p.onTela} />}
          {p.medico && <ControleDeChamada icone={ClipboardList} rotulo="Prontuário" ligado={aba !== 'ia'} aria-expanded={aba === 'ia'} onClick={() => abrir('ia')} />}
          <span className="sala-com-numero">
            <ControleDeChamada icone={MessageSquare} rotulo={p.naoLidas ? `Chat, ${p.naoLidas} ${p.naoLidas === 1 ? 'mensagem nova' : 'mensagens novas'}` : 'Chat'} ligado={aba !== 'chat'} aria-expanded={aba === 'chat'} onClick={() => abrir('chat')} />
            {p.naoLidas > 0 && <span aria-hidden>{p.naoLidas}</span>}
          </span>
          <ControleDeChamada icone={PhoneOff} rotulo={p.medico ? 'Encerrar a chamada' : 'Sair da chamada'} encerrar onClick={p.onEncerrar} />
        </div>
      </div>
      {aba && <PainelDaChamada {...p.painel} />}
    </div>
  )
}

const CSS = `
html, body { overflow: hidden; }
.az.sala { position: fixed; inset: 0; min-height: 0; padding: 12px; flex-direction: row; gap: 12px; }
.sala-palco { position: relative; flex: 1; min-width: 0; border-radius: 20px; overflow: hidden; }
.sala-remoto, .sala-neutro { position: absolute; inset: 0; width: 100%; height: 100%; }
.sala-neutro { display: grid; place-items: center; background: #6E7A92; font-size: 18px; }
.sala-texto { position: absolute; inset: 0; display: flex; flex-direction: column; padding: 28px clamp(8px, 4.2vw, 60px) 108px; overflow-y: auto; }
.sala-texto > :first-child:not(.sala-centro) { align-self: flex-start; }
.sala-centro { margin: auto 0; max-width: 100%; animation: az-entra .65s var(--curva) both; }
.sala-centro .az-lado { flex: none; }
.sala-gigante { margin: 10px 0 14px; font-size: clamp(52px, 9.4vw, 148px); font-weight: 500; line-height: 1; letter-spacing: -.055em; overflow-wrap: break-word; text-wrap: balance; }
.sala-linha { margin: 0; font-size: 18px; }
.sala-hora { display: flex; align-items: center; gap: 10px; margin-top: 24px; }
.sala-acoes { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 32px; }
.sala-topo { position: absolute; left: 16px; top: 16px; right: min(230px, 40%); display: flex; flex-wrap: wrap; gap: 8px; pointer-events: none; }
.sala-palco:not([data-video]) .sala-topo { top: auto; bottom: 34px; left: clamp(8px, 4.2vw, 60px); }
.sala-selo { display: inline-flex; align-items: center; gap: 9px; height: 34px; padding: 0 13px; border-radius: 10px; background: rgba(26,33,48,.62); font-size: 14px; font-weight: 500; white-space: nowrap; }
.sala-tempo { font-variant-numeric: tabular-nums; font-weight: 400; }
.sala-ponto { width: 8px; height: 8px; border-radius: 50%; background: #FF6B62; animation: pulse-record 1.6s ease-in-out infinite; }
.sala-faixa { position: absolute; left: 0; right: 0; bottom: 100px; display: flex; justify-content: center; pointer-events: none; padding: 0 12px; }
.sala-faixa span { padding: 10px 16px; border-radius: 12px; background: #fff; color: var(--tinta); font-size: 15px; font-weight: 500; }
.sala-eu { position: absolute; right: 16px; top: 16px; width: clamp(104px, 15vw, 208px); aspect-ratio: 4 / 3; border-radius: 12px; overflow: hidden; background: var(--noite); box-shadow: 0 0 0 2px rgba(255,255,255,.5); }
.sala-eu video { width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); display: block; }
.sala-eu-neutro, .sala-eu-off { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 13px; background: #59647A; text-align: center; padding: 6px; }
.sala-eu-off { background: var(--noite); }
.sala-controles { position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%); display: flex; gap: 12px; }
.sala-some { transition: opacity .25s; } .sala-some[data-oculto] { opacity: 0; pointer-events: none; }
.sala-com-numero { position: relative; }
.sala-com-numero > span { position: absolute; top: -3px; right: -3px; min-width: 22px; height: 22px; padding: 0 6px; box-sizing: border-box; border-radius: 11px; background: #fff; color: var(--tinta); font-size: 13px; font-weight: 600; line-height: 22px; text-align: center; pointer-events: none; }
.sala-dicas { position: absolute; left: 16px; top: 62px; width: min(320px, calc(100% - 32px)); display: grid; gap: 8px; }
.sala-dicas > div { display: grid; gap: 4px; padding: 12px 14px; border-radius: 14px; background: #fff; color: var(--texto); font-size: 13.5px; line-height: 1.45; animation: fade-in .25s ease-out; }
.sala-dicas b { display: flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 600; }
@media (max-width: 860px) {
  .sala-texto { padding: 20px 8px 100px; }
  .sala-palco:not([data-video]) .sala-eu { top: 12px; right: 4px; }
  .sala-palco:not([data-video]) .sala-topo { bottom: 82px; left: 8px; }
  .sala-acoes .az-acao { width: 100%; justify-content: center; }
}
@media (max-width: 480px) {
  .sala-controles { gap: 8px; bottom: 16px; } .sala .sala-controles .az-controle { width: 50px; height: 50px; }
  .sala-eu { aspect-ratio: 3 / 4; }
  .sala-dicas { top: 156px; }
}
@media (max-height: 520px) { .sala-gigante { font-size: 44px; } .sala-acoes { margin-top: 16px; } }
`
