'use client'
/** Antes de entrar na chamada: o médico confere a câmera e abre a sala; o paciente também autoriza a gravação. */
import { useState } from 'react'
import { AcaoAzul, AvisoAzul, ColunaAzul, ControleDeChamada, TelaAzul, TituloAzul } from '@/components/azul'
import { Mic, MicOff, Video, VideoOff } from '@/components/icones'
import { primeiroNome, tituloAntesDeAbrir, tituloDaEspera } from './regras'

type Props = {
  medico: boolean; demo: boolean; paciente?: string | null; nomeMedico?: string | null; hora: string | null
  videoRef: React.Ref<HTMLVideoElement>
  micOn: boolean; camOn: boolean; onMic: () => void; onCam: () => void; micPronto: boolean; nivel: number
  audios: MediaDeviceInfo[]; videos: MediaDeviceInfo[]; audioId: string; videoId: string; onAparelho: (tipo: 'audio' | 'video', id: string) => void
  autorizou: boolean; onAutorizou: (v: boolean) => void; entrando: boolean; onEntrar: () => void
}

export function AntesDeEntrar(p: Props) {
  const [faltou, setFaltou] = useState(false)
  const nome = primeiroNome(p.paciente)
  const entrar = () => {
    if (!p.medico && !p.autorizou) { setFaltou(true); return }
    p.onEntrar()
  }
  const apoio = p.medico
    ? `Confira a câmera e o microfone. ${nome || 'O paciente'} autoriza a gravação antes de entrar.`
    : p.hora ? `Sua consulta é às ${p.hora}. Confira a câmera e o microfone.` : 'Confira a câmera e o microfone antes de entrar.'
  return (
    <TelaAzul>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <TituloAzul apoio={apoio}>{p.medico ? tituloAntesDeAbrir(p.paciente, p.hora) : tituloDaEspera(p.paciente, p.nomeMedico)}</TituloAzul>
      <ColunaAzul larga>
        <div className="previa az-entra">
          {p.demo ? <div className="previa-neutra">Prévia da câmera</div> : <video ref={p.videoRef} autoPlay playsInline muted aria-label="Prévia da sua câmera" />}
          {!p.camOn && <div className="previa-off"><VideoOff size={22} aria-hidden />Câmera desligada</div>}
          <div className="previa-botoes">
            <ControleDeChamada icone={p.micOn ? Mic : MicOff} rotulo={p.micOn ? 'Desligar o microfone' : 'Ligar o microfone'} ligado={p.micOn} onClick={p.onMic} />
            <ControleDeChamada icone={p.camOn ? Video : VideoOff} rotulo={p.camOn ? 'Desligar a câmera' : 'Ligar a câmera'} ligado={p.camOn} onClick={p.onCam} />
          </div>
        </div>

        <div className="previa-som">
          <div className="az-trilho" aria-hidden><div style={{ width: `${p.micOn && p.micPronto ? p.nivel : 0}%`, transition: 'width .12s linear' }} /></div>
          <span>{!p.micOn ? 'Microfone desligado.' : 'Fale alguma coisa. A barra mexe quando o microfone ouve você.'}</span>
        </div>

        {(p.audios.length > 1 || p.videos.length > 1) && (
          <details className="previa-trocar">
            <summary>Trocar microfone ou câmera</summary>
            <div>
              {p.audios.length > 1 && <label>Microfone
                <select value={p.audioId} onChange={e => p.onAparelho('audio', e.target.value)}>
                  {!p.audioId && <option value="">Padrão do aparelho</option>}
                  {p.audios.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Microfone ${i + 1}`}</option>)}
                </select></label>}
              {p.videos.length > 1 && <label>Câmera
                <select value={p.videoId} onChange={e => p.onAparelho('video', e.target.value)}>
                  {!p.videoId && <option value="">Padrão do aparelho</option>}
                  {p.videos.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Câmera ${i + 1}`}</option>)}
                </select></label>}
            </div>
          </details>
        )}

        {!p.medico && (
          <label className="previa-aceite">
            <input type="checkbox" checked={p.autorizou} onChange={e => { p.onAutorizou(e.target.checked); setFaltou(false) }} />
            <span>Autorizo gravar a conversa para gerar o prontuário. O áudio não fica guardado.</span>
          </label>
        )}
        {faltou && <AvisoAzul>Para entrar, marque a autorização acima. Se preferir não gravar, fale com a clínica.</AvisoAzul>}

        <AcaoAzul tom="branca" larga icone={Video} carregando={p.entrando} onClick={entrar} style={{ justifyContent: 'center', marginTop: 6 }}>
          {p.entrando ? 'Entrando' : p.medico ? 'Abrir a sala' : 'Entrar na consulta'}
        </AcaoAzul>
      </ColunaAzul>
    </TelaAzul>
  )
}

const CSS = `
.previa { position: relative; aspect-ratio: 16 / 10; border-radius: 20px; overflow: hidden; background: rgba(26,33,48,.32); }
.previa video { width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); display: block; }
.previa-neutra, .previa-off { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 16px; }
.previa-off { background: var(--noite); }
.previa-botoes { position: absolute; left: 0; right: 0; bottom: 18px; display: flex; justify-content: center; gap: 12px; }
.previa-som { display: grid; gap: 10px; padding: 8px 2px; font-size: 15px; }
.previa-trocar summary { cursor: pointer; padding: 10px 2px; font-size: 16px; font-weight: 500; border-radius: 8px; }
.previa-trocar > div { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; padding: 6px 2px 10px; }
.previa-trocar label { display: grid; gap: 6px; font-size: 15px; min-width: 0; }
.previa-trocar select { width: 100%; height: 48px; padding: 0 14px; border: 0; border-radius: 12px; background-color: #fff; color: var(--tinta); font-size: 15px; }
.previa-aceite { display: flex; align-items: flex-start; gap: 14px; padding: 16px 18px; border-radius: 16px; background: var(--sobre-azul-opcao); font-size: 17px; font-weight: 500; line-height: 1.4; cursor: pointer; }
.previa-aceite input { width: 24px; height: 24px; margin: 0; flex: none; accent-color: #1D2A44; cursor: pointer; }
.previa-aceite:has(input:focus-visible) { outline: 2px solid #fff; outline-offset: 3px; }
@media (max-width: 860px) { .previa { aspect-ratio: 4 / 3; } }
`
