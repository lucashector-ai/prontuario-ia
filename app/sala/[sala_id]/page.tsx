'use client'
import { FILTRO_APOIO } from '@/lib/cargos'
import { COLUNAS_MEDICO } from '@/lib/medico-colunas'
import { log } from '@/lib/logger'
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase as sb } from '@/lib/supabase'
import { useTranscricao } from '@/lib/transcricao/useTranscricao'
import { lerAoVivo } from '@/lib/transcricao/aoVivo'
import { registrarAcesso } from '@/lib/auditoria'
import { copiarTexto } from '@/lib/copiar'
import { avisoDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'
import { pacienteDemo } from '@/lib/demo-dados'
import { FALAS_DEMO, prontuarioDemo } from '@/components/atendimento/prontuarioDemo'
import { camposConsentimento } from '@/components/atendimento/ConsentimentoGravacao'
import { notificar } from '@/components/ui/dialogos'
import { MemedPrescricao } from '@/components/MemedPrescricao'
import { AntesDeEntrar } from '@/components/sala/AntesDeEntrar'
import { Chamada } from '@/components/sala/Chamada'
import { EncerradaMedico } from '@/components/sala/EncerradaMedico'
import { CarregandoSala, EncerradaPaciente, ErroSala } from '@/components/sala/Momentos'
import type { AbaPainel, Anexo, ConexaoSala, Insight, Mensagem } from '@/components/sala/tipos'
import { anexoSeguro, TEXTO_AUTORIZOU, textoSalaAberta } from '@/components/sala/regras'

const ICE = { iceServers: [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
]}

type Tela = 'carregando' | 'precall' | 'chamada' | 'encerrado' | 'encerrada_paciente' | 'erro'

export default function Sala({ params }: { params: { sala_id: string } }) {
  const { sala_id } = params
  const [tela, setTela] = useState<Tela>('carregando')
  const [memedAberto, setMemedAberto] = useState(false)
  const [pacienteSala, setPacienteSala] = useState<any>(null)
  const [medicoSala, setMedicoSala] = useState<any>(null)
  const [sala, setSala] = useState<any>(null)
  const [isMedico, setIsMedico] = useState(false)
  // Só a sala do médico sabe o horário (o paciente entra sem login e recebe o que /api/sala devolver)
  const [horario, setHorario] = useState<string | null>(null)
  const [nomeMedicoDaSala, setNomeMedicoDaSala] = useState<string | null>(null)
  const [micOn, setMicOn] = useState(true)
  const [camOn, setCamOn] = useState(true)
  const [chatAberto, setChatAberto] = useState(false)
  const [chat, setChat] = useState<Mensagem[]>([])
  const [msgInput, setMsgInput] = useState('')
  const [naoLidas, setNaoLidas] = useState(0)
  const [timer, setTimer] = useState(0)
  const [erro, setErro] = useState<{ titulo: string; texto: string; tentar?: boolean } | null>(null)
  const [micVol, setMicVol] = useState(0)
  const [micOkEspera, setMicOkEspera] = useState(false)
  const [entrando, setEntrando] = useState(false)
  const [remoteConectado, setRemoteConectado] = useState(false)
  const [anexos, setAnexos] = useState<Anexo[]>([])
  const [enviandoAnexo, setEnviandoAnexo] = useState(false)
  // Conexão com o outro lado: oscilando volta sozinha; caiu pede "Entrar de novo"
  const [conexao, setConexao] = useState<ConexaoSala>('ok')
  const [remotoSemVideo, setRemotoSemVideo] = useState(false)
  const [compartilhando, setCompartilhando] = useState(false)
  const [salaAbertaEm, setSalaAbertaEm] = useState<number | null>(null)
  const [saiu, setSaiu] = useState(false)
  // Consentimento: o paciente aceita antes de entrar e avisa o médico pelo chat da sala
  const [autorizou, setAutorizou] = useState(false)
  const autorizouRef = useRef(false); autorizouRef.current = autorizou
  const [autorizadoEm, setAutorizadoEm] = useState<string | null>(null)
  const [demo, setDemo] = useState(false)
  const [gravandoDemo, setGravandoDemo] = useState(false)
  const [audioInputId, setAudioInputId] = useState('')
  const [videoInputId, setVideoInputId] = useState('')
  const [audioInputs, setAudioInputs] = useState<MediaDeviceInfo[]>([])
  const [videoInputs, setVideoInputs] = useState<MediaDeviceInfo[]>([])
  const [transcricao, setTranscrição] = useState('')
  // Transcrição: voz do médico + voz do paciente (áudio da chamada) misturadas, ao vivo + revisão final
  const motor = useTranscricao(t => setTranscrição(t), { obterStream: () => streamRef.current })
  // Os eventos da chamada são criados uma vez só; pela ref eles enxergam a gravação de agora
  const motorRef = useRef(motor); motorRef.current = motor
  const gravando = demo ? gravandoDemo : motor.gravando
  const [processando, setProcessando] = useState(false)
  const [falhaProntuario, setFalhaProntuario] = useState(false)
  const [prontuarioData, setProntuarioData] = useState<any>(null)
  // Modo Perfeita — transcrição + IA ao vivo (estilo chat)
  const [modoPerfeita, setModoPerfeita] = useState(false)
  const [mensagensIA, setMensagensIA] = useState<Insight[]>([])
  const [carregandoSugestoes, setCarregandoSugestoes] = useState(false)
  const chatIARef = useRef<HTMLDivElement>(null)
  const mensagensVistasRef = useRef<Set<string>>(new Set())
  const [toastsIA, setToastsIA] = useState<(Insight & { id: string })[]>([])
  const [salvando, setSalvando] = useState(false)
  const [salvado, setSalvado] = useState(false)
  const camposRef = useRef<Record<string, string>>({})

  const localRef = useRef<HTMLVideoElement>(null)
  const remoteRef = useRef<HTMLVideoElement>(null)
  const esperaRef = useRef<HTMLVideoElement>(null)
  const pcRef = useRef<RTCPeerConnection | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const envioDeVideo = useRef<RTCRtpSender | null>(null)
  const autorizadoRef = useRef(false)
  const demoRef = useRef(false)
  const esperaStreamRef = useRef<MediaStream | null>(null)
  const pedidoEspera = useRef(0)
  const channelRef = useRef<any>(null)
  const timerRef = useRef<any>(null)
  const ctxEsperaRef = useRef<AudioContext | null>(null)
  const telaRef = useRef<MediaStream | null>(null)
  const entrouRef = useRef(false)
  const tentativasRef = useRef(0)
  const paraDemoRef = useRef<() => void>(() => {})
  const volFrameRef = useRef<number>(0)
  const papelRef = useRef('')
  const iceBufRef = useRef<RTCIceCandidateInit[]>([])
  const remoteSetRef = useRef(false)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (ehDemo()) { abrirDemo(); return () => paraDemoRef.current() }
    const med = localStorage.getItem('medico')
    const adm = localStorage.getItem('clinica_admin')
    const ehMedico = !!(med || adm)
    papelRef.current = ehMedico ? 'medico' : 'paciente'
    setIsMedico(ehMedico)
    if (med) {
      try { setMedicoSala(JSON.parse(med)) } catch {}
    } else if (adm) {
      try {
        const a = JSON.parse(adm)
        if (a.clinica_id) {
          sb.from('medicos').select(COLUNAS_MEDICO).eq('clinica_id', a.clinica_id).not('cargo', 'in', FILTRO_APOIO).eq('ativo', true).limit(1).single().then(({ data }) => {
            if (data) setMedicoSala(data)
          })
        }
      } catch {}
    }
    carregarSala()
    return () => pararEspera()
  }, [sala_id])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chat])

  useEffect(() => {
    if (chatAberto) setNaoLidas(0)
  }, [chatAberto])

  // Conecta stream local ao PiP quando tela de chamada renderiza
  // Usa setTimeout pois o ref pode no estar pronto no primeiro tick
  useEffect(() => {
    if ((tela === 'chamada' || tela === 'precall') && streamRef.current) {
      const conectar = () => {
        if (localRef.current && streamRef.current) {
          localRef.current.srcObject = streamRef.current
        }
      }
      conectar()
      // Retry aps 100ms por segurana (ref pode estar null no primeiro tick)
      const t = setTimeout(conectar, 100)
      return () => clearTimeout(t)
    }
  }, [tela])

  const carregarSala = async () => {
    // Pelo servidor: o paciente entra sem login e não tem acesso direto ao banco
    const r = await fetch(`/api/sala/${encodeURIComponent(String(sala_id))}`).catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    if (!r || r.status >= 500) { setErro({ titulo: 'A sala não abriu', texto: 'Confira a sua internet e tente de novo.', tentar: true }); setTela('erro'); return }
    if (r.status === 410) { setErro({ titulo: 'Esta consulta já terminou', texto: 'Se precisar falar de novo com o médico, peça um link novo para a clínica.' }); setTela('erro'); return }
    if (!r.ok || !j.sala) { setErro({ titulo: 'Esta sala não existe mais', texto: 'O link pode ter mudado. Peça o link novo para a clínica.' }); setTela('erro'); return }
    setSala(j.sala)
    if (j.paciente) setPacienteSala(j.paciente)
    if (j.medico?.nome) setNomeMedicoDaSala(j.medico.nome)
    if (j.horario) setHorario(j.horario)
    else if (papelRef.current === 'medico' && j.sala.agendamento_id) {
      sb.from('agendamentos').select('data_hora').eq('id', j.sala.agendamento_id).maybeSingle().then(({ data }) => { if (data?.data_hora) setHorario(data.data_hora) })
    }
    iniciarEspera()
  }

  //  ANTES DE ENTRAR
  // Médico e paciente passam por aqui. O paciente só entra depois de autorizar a gravação.
  const midia = (audio = audioInputId, video = videoInputId): MediaStreamConstraints => ({
    video: video ? { deviceId: { ideal: video } } : true,
    audio: audio ? { deviceId: { ideal: audio } } : true,
  })
  const semCamera = () => {
    setErro({ titulo: 'Precisamos da câmera e do microfone', texto: 'Toque no cadeado ao lado do endereço desta página, permita câmera e microfone e tente de novo.', tentar: true })
    setTela('erro')
  }

  const iniciarEspera = async (audio?: string, video?: string) => {
    setTela('precall')
    const pedido = ++pedidoEspera.current
    if (demoRef.current) { setMicOkEspera(true); setMicVol(46); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia(midia(audio, video))
      // Trocou de aparelho ou entrou na chamada enquanto este abria: desliga o que chegou atrasado
      if (pedido !== pedidoEspera.current) { stream.getTracks().forEach(t => t.stop()); return }
      esperaStreamRef.current = stream
      stream.getAudioTracks().forEach(t => { t.enabled = micOn })
      stream.getVideoTracks().forEach(t => { t.enabled = camOn })
      if (esperaRef.current) esperaRef.current.srcObject = stream
      carregarDispositivos()   // com a permissão dada, os nomes dos aparelhos aparecem

      // Nível do microfone
      const ctx = new AudioContext()
      ctxEsperaRef.current = ctx
      const src = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      src.connect(analyser)
      setMicOkEspera(true)

      const loop = () => {
        const buf = new Uint8Array(analyser.frequencyBinCount)
        analyser.getByteFrequencyData(buf)
        const avg = buf.reduce((a, b) => a + b, 0) / buf.length
        setMicVol(Math.min(100, avg * 2.5))
        volFrameRef.current = requestAnimationFrame(loop)
      }
      loop()
    } catch { if (pedido === pedidoEspera.current) semCamera() }
  }

  const pararEspera = () => {
    pedidoEspera.current++
    esperaStreamRef.current?.getTracks().forEach(t => t.stop())
    esperaStreamRef.current = null
    cancelAnimationFrame(volFrameRef.current)
    ctxEsperaRef.current?.close().catch(() => {})
    ctxEsperaRef.current = null
  }

  const trocarAparelho = (tipo: 'audio' | 'video', id: string) => {
    if (tipo === 'audio') setAudioInputId(id); else setVideoInputId(id)
    pararEspera()
    iniciarEspera(tipo === 'audio' ? id : audioInputId, tipo === 'video' ? id : videoInputId)
  }

  //  ENTRAR NA CHAMADA 
  const entrarNaChamada = async () => {
    setEntrando(true)
    if (demoRef.current) { entrarDemo(); return }
    pararEspera()

    const papel = papelRef.current
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia(midia())
    } catch {
      setEntrando(false)
      semCamera()
      return
    }
    // Quem desligou o microfone ou a câmera antes de entrar entra com eles desligados
    stream.getAudioTracks().forEach(t => { t.enabled = micOn })
    stream.getVideoTracks().forEach(t => { t.enabled = camOn })
    streamRef.current = stream
    if (localRef.current) localRef.current.srcObject = stream

    const pc = new RTCPeerConnection(ICE)
    pcRef.current = pc
    stream.getTracks().forEach(t => { const envio = pc.addTrack(t, stream); if (t.kind === 'video') envioDeVideo.current = envio })

    // Keepalive data channel
    try {
      const dc = pc.createDataChannel('keepalive')
      dc.onopen = () => {
        const ping = setInterval(() => {
          try { if (dc.readyState === 'open') dc.send('ping') } catch {}
          if (dc.readyState === 'closed') clearInterval(ping)
        }, 10000)
      }
    } catch {}

    pc.ontrack = (e) => {
      if (remoteRef.current && e.streams[0]) {
        remoteRef.current.srcObject = e.streams[0]
        // Paciente entrou com a gravação já rodando: mistura a voz dele também
        if (motorRef.current.gravando && e.track.kind === 'audio') motorRef.current.adicionarFonte(e.streams[0])
        if (e.track.kind === 'video') {
          setRemotoSemVideo(false)
          e.track.onmute = () => setRemotoSemVideo(true)
          e.track.onunmute = () => setRemotoSemVideo(false)
        }
        setRemoteConectado(true)
        setTela('chamada')
        setEntrando(false)
        if (e.track.kind === 'audio') tocarSom('entrada')
        if (!timerRef.current) timerRef.current = setInterval(() => setTimer(t => t + 1), 1000)
        fetch(`/api/sala/${encodeURIComponent(String(sala_id))}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'em_andamento' }) }).catch(() => {})
      }
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) send('ice', e.candidate.toJSON())
    }

    pc.onconnectionstatechange = () => {
      if (pcRef.current !== pc) return
      if (pc.connectionState === 'connected') { tentativasRef.current = 0; setConexao('ok') }
      if (pc.connectionState === 'disconnected') setConexao('oscilando')   // queda momentânea não encerra
      if (pc.connectionState === 'failed') { setConexao('caiu'); pc.restartIce() }
    }

    const channel = sb.channel('sala:' + sala_id, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'offer' }, async ({ payload }) => {
        if (payload.de === papel) return
        // Os dois ofereceram ao mesmo tempo: vale a oferta do médico, o paciente desfaz a dele e responde
        if (pc.signalingState === 'have-local-offer') {
          if (papel === 'medico') return
          await pc.setLocalDescription({ type: 'rollback' })
        }
        await pc.setRemoteDescription(new RTCSessionDescription(payload.dados))
        remoteSetRef.current = true
        for (const c of iceBufRef.current) { try { await pc.addIceCandidate(new RTCIceCandidate(c)) } catch {} }
        iceBufRef.current = []
        const answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)
        send('answer', { type: answer.type, sdp: answer.sdp })
      })
      .on('broadcast', { event: 'answer' }, async ({ payload }) => {
        if (payload.de === papel) return
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(payload.dados))
          remoteSetRef.current = true
          for (const c of iceBufRef.current) { try { await pc.addIceCandidate(new RTCIceCandidate(c)) } catch {} }
          iceBufRef.current = []
        }
      })
      .on('broadcast', { event: 'ice' }, async ({ payload }) => {
        if (payload.de === papel) return
        if (remoteSetRef.current) { try { await pc.addIceCandidate(new RTCIceCandidate(payload.dados)) } catch {} }
        else iceBufRef.current.push(payload.dados)
      })
      .on('broadcast', { event: 'pronto' }, ({ payload }) => {
        if (payload.de === papel) return
        if (papel === 'paciente' && autorizouRef.current) send('chat', TEXTO_AUTORIZOU)   // médico chegou depois
        // Já conversamos antes, ou a oferta anterior ficou sem resposta: o outro lado entrou de novo e a rota precisa ser refeita
        if (pcRef.current && (remoteSetRef.current || pcRef.current.signalingState !== 'stable')) renegociar(pcRef.current)
        else if (pcRef.current) fazerOffer(pcRef.current)
        if (papel === 'paciente' && !pcRef.current) entrarNaChamada()
      })
      .on('broadcast', { event: 'anexo' }, ({ payload }) => {
        if (payload.de === papelRef.current || !anexoSeguro(payload.dados?.url)) return
        const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
        const papel = papelRef.current
        setAnexos(p => [...p, { nome: String(payload.dados.nome || 'arquivo'), url: payload.dados.url, tipo: String(payload.dados.tipo || ''), de: papel === 'medico' ? 'Paciente' : 'Medico', hora }])
        setNaoLidas(n => n + 1)
        tocarSom('mensagem')
      })
      .on('broadcast', { event: 'chat' }, ({ payload }) => {
        if (payload.de === papel) return
        if (papel === 'medico' && payload.dados === TEXTO_AUTORIZOU) {
          if (autorizadoRef.current) return   // o paciente reenviou ao entrar de novo
          autorizadoRef.current = true
          setAutorizadoEm(new Date().toISOString())
        }
        const nova = { de: payload.de === 'medico' ? 'Medico' : 'Paciente', msg: payload.dados, hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) }
        setChat(p => [...p, nova])
        setNaoLidas(n => n + 1)
        tocarSom('mensagem')
      })
      .on('broadcast', { event: 'encerrar' }, () => {
        tocarSom('saida')
        if (papelRef.current === 'paciente') {
          // Limpa recursos mas NÃO fecha janela nem redireciona — mostra tela de fim
          clearInterval(timerRef.current as any)
          telaRef.current?.getTracks().forEach(t => t.stop())
          streamRef.current?.getTracks().forEach(t => t.stop())
          pcRef.current?.close()
          channelRef.current?.unsubscribe()
          if (localRef.current) localRef.current.srcObject = null
          if (remoteRef.current) remoteRef.current.srcObject = null
          setTela('encerrada_paciente')
        } else {
          encerrarLocal()
        }
      })
      .subscribe(async (s) => {
        if (s === 'SUBSCRIBED') {
          setTela('chamada')
          if (localRef.current && streamRef.current) localRef.current.srcObject = streamRef.current
          setEntrando(false)
          setSalaAbertaEm(a => a ?? Date.now())
          if (entrouRef.current && pc.connectionState === 'connected') return   // só o canal oscilou, a chamada segue
          send('pronto', { papel })
          if (entrouRef.current) return   // o canal voltou de uma queda: a gravação já está rodando
          entrouRef.current = true
          if (papel === 'paciente' && autorizouRef.current) {
            send('chat', TEXTO_AUTORIZOU)
            setChat(p => [...p, { de: 'Voce', msg: TEXTO_AUTORIZOU, hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) }])
          }
          // Garante que o PiP recebe o stream aps render
          setTimeout(() => {
            if (localRef.current && streamRef.current) {
              localRef.current.srcObject = streamRef.current
            }
          }, 200)
          // Medico: inicia gravacao automaticamente
          if (papel === 'medico') setTimeout(() => iniciarGravação(), 500)
        }
      })

    channelRef.current = channel
  }

  const fazerOffer = async (pc: RTCPeerConnection) => {
    if (pc.signalingState !== 'stable') return
    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    send('offer', { type: offer.type, sdp: offer.sdp })
  }

  // Refaz a rota da chamada pelos mesmos eventos de sempre (offer e answer)
  const renegociar = async (pc: RTCPeerConnection) => {
    try {
      if (pc.signalingState === 'have-local-offer') await pc.setLocalDescription({ type: 'rollback' })
      pc.restartIce()
      await fazerOffer(pc)
    } catch (e: any) { log.warn('[sala] renegociar', e?.message || e) }
  }

  /** "Entrar de novo", depois que a chamada caiu. O médico não recarrega a página: perderia a gravação. */
  const entrarDeNovo = () => {
    if (demoRef.current) { setConexao('ok'); return }
    const pc = pcRef.current
    if (papelRef.current === 'paciente' && tentativasRef.current >= 1) { window.location.reload(); return }
    tentativasRef.current++
    setConexao('oscilando')
    if (papelRef.current === 'medico' && pc) renegociar(pc)
    else send('pronto', { papel: papelRef.current })
    setTimeout(() => { if (pcRef.current === pc && pc && !['connected', 'closed'].includes(pc.connectionState)) setConexao('caiu') }, 15000)
  }

  //  COMPARTILHAR A TELA: troca só a imagem enviada, sem mexer na conexão nem na gravação
  const pararTela = () => {
    telaRef.current?.getTracks().forEach(t => { t.onended = null; t.stop() })
    telaRef.current = null
    setCompartilhando(false)
    const camera = streamRef.current?.getVideoTracks()[0] || null
    envioDeVideo.current?.replaceTrack(camera).catch(() => {})
  }
  const alternarTela = async () => {
    if (demoRef.current) { setCompartilhando(v => !v); return }
    if (telaRef.current) { pararTela(); return }
    try {
      const t = await navigator.mediaDevices.getDisplayMedia({ video: true })
      const faixa = t.getVideoTracks()[0]
      if (!faixa || !envioDeVideo.current) { t.getTracks().forEach(x => x.stop()); return }
      try { faixa.contentHint = 'detail' } catch {}
      await envioDeVideo.current.replaceTrack(faixa)
      faixa.onended = pararTela
      telaRef.current = t
      setCompartilhando(true)
    } catch (e: any) {
      if (e?.name !== 'NotAllowedError') notificar('Não foi possível compartilhar a tela neste navegador.', 'erro')
    }
  }

  const send = (tipo: string, dados: any) => {
    channelRef.current?.send({ type: 'broadcast', event: tipo, payload: { dados, de: papelRef.current } })
  }

  const encerrarLocal = () => {
    clearInterval(timerRef.current)
    telaRef.current?.getTracks().forEach(t => t.stop())
    pcRef.current?.close()
    streamRef.current?.getTracks().forEach(t => t.stop())
    channelRef.current?.unsubscribe()
    if (localRef.current) localRef.current.srcObject = null
    if (remoteRef.current) remoteRef.current.srcObject = null
    setTela('encerrado')
  }

  const encerrar = async () => {
    if (demoRef.current) { encerrarDemo(); return }
    send('encerrar', {})
    await fetch(`/api/sala/${encodeURIComponent(String(sala_id))}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'encerrada', duracao_segundos: timer }) }).catch(() => {})
    // Para a gravação (o texto final, já revisado, vem na promessa)
    const textoFinal = motor.gravando || motor.gravandoPausado ? motor.pararGravacao() : Promise.resolve(transcricao)
    encerrarLocal()
    if (papelRef.current === 'paciente') {
      setTimeout(() => { try { window.close() } catch {} }, 3000)
      return
    }
    // Medico: transcreve e gera prontuario
    if (papelRef.current === 'medico') {
      setProcessando(true)
      const texto = ((await textoFinal) || transcricao || '').trim()
      if (texto && texto.trim().length > 10) {
        await gerarProntuario(texto)
      } else {
        setProcessando(false)
      }
    }
  }

  // Antes de entrar vale para a prévia; na chamada, para o que o outro lado recebe
  const aparelhos = () => streamRef.current || esperaStreamRef.current
  const toggleMic = () => { if (demoRef.current) { setMicOn(v => !v); return } aparelhos()?.getAudioTracks().forEach(t => { t.enabled = !t.enabled; setMicOn(t.enabled) }) }
  const toggleCam = () => { if (demoRef.current) { setCamOn(v => !v); return } aparelhos()?.getVideoTracks().forEach(t => { t.enabled = !t.enabled; setCamOn(t.enabled) }) }
  // Inicia gravao  captura o udio local do mdico
  // Modo Perfeita: IA sugere durante a consulta (estilo chat)
  const buscarSugestoes = async (texto: string) => {
    if (!texto || texto.trim().length < 50 || carregandoSugestoes) return
    if (demoRef.current) {
      const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      setMensagensIA(p => p.length ? p : [
        { tipo: 'foco', texto: 'Dor de cabeça há uma semana, sem sinais de alarme até agora.', hora },
        { tipo: 'sugestao', texto: 'Pergunte sobre sono, telas e uso de analgésico por semana.', hora },
      ])
      return
    }
    setCarregandoSugestoes(true)
    // Timeout de 8s pra não travar o fluxo se a API demorar
    const ctrl = new AbortController()
    const timeoutId = setTimeout(() => ctrl.abort(), 8000)
    try {
      const med = localStorage.getItem('medico')
      const medObj = med ? JSON.parse(med) : null
      // Limita texto enviado aos últimos 1500 chars (API já corta, mas evita payload grande)
      const trechoRecente = texto.slice(-1500)
      const res = await fetch('/api/sugestoes-consulta', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcricao: trechoRecente, especialidade: medObj?.especialidade || '' }),
        signal: ctrl.signal,
      })
      if (!res.ok) {
        log.warn('[ModoPerfeita] API retornou', res.status)
        return
      }
      const data = await res.json()
      if (data.error) {
        log.warn('[ModoPerfeita] API error:', data.error)
        return
      }
      const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      const novas: Insight[] = []
      if (data.foco && !mensagensVistasRef.current.has('foco:' + data.foco)) {
        mensagensVistasRef.current.add('foco:' + data.foco)
        novas.push({ tipo: 'foco', texto: data.foco, hora })
      }
      for (const s of (data.sugestoes || [])) {
        const key = 'sug:' + s
        if (!mensagensVistasRef.current.has(key)) {
          mensagensVistasRef.current.add(key)
          novas.push({ tipo: 'sugestao', texto: s, hora })
        }
      }
      for (const a of (data.alertas || [])) {
        const key = 'alt:' + a
        if (!mensagensVistasRef.current.has(key)) {
          mensagensVistasRef.current.add(key)
          novas.push({ tipo: 'alerta', texto: a, hora })
        }
      }
      // Evita crescimento infinito da ref de dedup (mantém últimos 50 hashes)
      if (mensagensVistasRef.current.size > 50) {
        const arr = Array.from(mensagensVistasRef.current).slice(-30)
        mensagensVistasRef.current = new Set(arr)
      }
      if (novas.length > 0) {
        // Mantém só últimos 30 insights no histórico (evita lag em consultas longas)
        setMensagensIA(prev => [...prev, ...novas].slice(-30))
        // Toasts flutuantes: mostra as novas por 20s no canto, máximo 4 simultâneas
        const novoToasts = novas.map(m => ({ ...m, id: Date.now() + '_' + Math.random().toString(36).slice(-4) }))
        setToastsIA(prev => [...prev, ...novoToasts].slice(-4))
        novoToasts.forEach(t => {
          setTimeout(() => setToastsIA(prev => prev.filter(x => x.id !== t.id)), 20000)
        })
      }
    } catch (e: any) {
      if (e?.name === 'AbortError') {
        log.warn('[ModoPerfeita] request timeout — próxima tentativa virá com mais contexto')
      } else {
        log.error('[ModoPerfeita] erro:', e?.message || e)
      }
    } finally {
      clearTimeout(timeoutId)
      setCarregandoSugestoes(false)
    }
  }

  useEffect(() => {
    if (!modoPerfeita || !transcricao || transcricao.trim().length < 50) return
    const timer = setTimeout(() => buscarSugestoes(transcricao), 500)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcricao, modoPerfeita])

  // Ao ligar Modo Perfeita, garante que está gravando (o paciente autorizou antes de entrar)
  useEffect(() => {
    if (modoPerfeita && !gravando && tela === 'chamada' && isMedico) {
      iniciarGravação()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modoPerfeita])

  // Auto-scroll no chat da IA quando chega mensagem nova
  useEffect(() => {
    chatIARef.current?.scrollTo({ top: chatIARef.current.scrollHeight, behavior: 'smooth' })
  }, [mensagensIA])

  const iniciarGravação = async () => {
    if (!streamRef.current) return
    await motor.iniciarGravacao()
    // Paciente já na chamada: inclui a voz dele
    const remoto = remoteRef.current?.srcObject as MediaStream | null
    if (remoto) motor.adicionarFonte(remoto)
  }

  const pararGravação = () => { motor.pararGravacao() }

  const toggleGravação = () => {
    if (demoRef.current) { setGravandoDemo(v => !v); return }
    if (gravando) pararGravação()
    else iniciarGravação()
  }

  // Gera pronturio a partir da transcrio via Claude
  const gerarProntuario = async (textoTranscrição: string) => {
    if (!textoTranscrição.trim()) return
    setProcessando(true); setFalhaProntuario(false)
    try {
      const r = await fetch('/api/estruturar', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcricao: textoTranscrição, ao_vivo: lerAoVivo() })
      })
      const d = await r.json()
      if (r.ok && d && !d.error) setProntuarioData(d)
      else setFalhaProntuario(true)
    } catch { setFalhaProntuario(true) }
    setProcessando(false)
  }

  const salvarProntuario = async () => {
    if (salvando || salvado) return
    if (demoRef.current) { avisoDemo(); setSalvado(true); return }
    setSalvando(true)
    try {
      const med = JSON.parse(localStorage.getItem('medico') || '{}')
      const campos = camposRef.current
      const pd = prontuarioData?.prontuario ?? prontuarioData ?? {}
      // Mesmo padrão da Nova Consulta: spread do prontuario inteiro vindo da IA,
      // mas sobrescrevendo S/O/A/P + receita com edições do médico (camposRef).
      const body = {
        // O prontuário é de quem é a sala, mesmo com um colega ou a conta da clínica aberta aqui
        medico_id: sala?.medico_id || med.id || medicoSala?.id,
        paciente_id: sala?.paciente_id || null,
        transcricao: transcricao || '',
        ...pd,
        // Edições manuais sobrescrevem o que veio da IA
        ...(campos.subjetivo !== undefined && { subjetivo: campos.subjetivo }),
        ...(campos.objetivo !== undefined && { objetivo: campos.objetivo }),
        ...(campos.avaliacao !== undefined && { avaliacao: campos.avaliacao }),
        ...(campos.plano !== undefined && { plano: campos.plano }),
        ...(campos.receita !== undefined && { receita: campos.receita }),
        ...(autorizadoEm && transcricao ? { ...camposConsentimento(true), gravacao_autorizada_em: autorizadoEm } : {}),
      }
      log.info('[salvar] body keys:', Object.keys(body))
      const r = await fetch('/api/consultas', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      const d = await r.json()
      if (d.id) {
        registrarAcesso({ acao: 'editou', recurso: 'consulta', recursoId: d.id, pacienteId: sala?.paciente_id || null, detalhes: { origem: 'teleconsulta' } })
        setSalvado(true)
      } else notificar('O prontuário não foi salvo. Tente de novo.', 'erro')
    } catch (err) { log.error('Erro salvar:', err); notificar('O prontuário não foi salvo. Confira a internet e tente de novo.', 'erro') }
    setSalvando(false)
  }

  const carregarDispositivos = async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      setAudioInputs(devices.filter(d => d.kind === 'audioinput'))
      setVideoInputs(devices.filter(d => d.kind === 'videoinput'))
    } catch(e) {}
  }

  const tocarSom = (tipo: 'entrada' | 'saida' | 'mensagem') => {
    try {
      const ctx = new AudioContext()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      gain.gain.setValueAtTime(0.3, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6)
      if (tipo === 'entrada') {
        // Dois tons ascendentes  "ding dong"
        osc.frequency.setValueAtTime(520, ctx.currentTime)
        osc.frequency.setValueAtTime(660, ctx.currentTime + 0.15)
      } else if (tipo === 'saida') {
        // Dois tons descendentes
        osc.frequency.setValueAtTime(660, ctx.currentTime)
        osc.frequency.setValueAtTime(440, ctx.currentTime + 0.15)
      } else {
        // Mensagem  tom curto suave
        osc.frequency.setValueAtTime(880, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2)
      }
      osc.start(ctx.currentTime)
      osc.stop(ctx.currentTime + 0.6)
    } catch {}
  }

  // Comprime imagem via canvas pra caber nos 512KB do broadcast Realtime
  const comprimirImagem = (file: File): Promise<string> => new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      // Reduz dimensão se for muito grande (max 1600px no maior lado)
      const maxDim = 1600
      let { width, height } = img
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height)
        width = Math.round(width * scale)
        height = Math.round(height * scale)
      }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) { reject(new Error('canvas ctx falhou')); return }
      ctx.drawImage(img, 0, 0, width, height)
      // JPEG quality 0.7 — equilíbrio entre qualidade visual e peso
      const dataUrl = canvas.toDataURL('image/jpeg', 0.7)
      resolve(dataUrl)
    }
    img.onerror = () => reject(new Error('falha ao carregar imagem'))
    img.src = URL.createObjectURL(file)
  })

  const fileToBase64 = (file: File): Promise<string> => new Promise((res, rej) => {
    const reader = new FileReader()
    reader.onload = () => res(reader.result as string)
    reader.onerror = rej
    reader.readAsDataURL(file)
  })

  const enviarAnexo = async (file: File) => {
    if (!file || enviandoAnexo) return
    setEnviandoAnexo(true)
    try {
      const ehImagem = file.type.startsWith('image/')
      let base64: string
      let nomeFinal = file.name
      let tipoFinal = file.type

      if (ehImagem) {
        // Sempre comprime imagens (cabe no broadcast 512KB)
        base64 = await comprimirImagem(file)
        tipoFinal = 'image/jpeg'
        // Renomeia pra .jpg pra refletir o formato comprimido
        nomeFinal = file.name.replace(/\.(png|webp|heic|heif|gif|bmp)$/i, '.jpg')
      } else {
        // Não-imagem: valida tamanho antes de codificar
        if (file.size > 400 * 1024) {
          notificar('Arquivo muito grande (máx. 400 KB). Comprima ou envie como imagem.', 'erro')
          setEnviandoAnexo(false)
          return
        }
        base64 = await fileToBase64(file)
      }

      // Verifica tamanho final do base64 antes de mandar
      if (base64.length > 500_000) {
        notificar('Arquivo ainda muito grande após compressão. Tente uma imagem menor.', 'erro')
        setEnviandoAnexo(false)
        return
      }

      const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      const anexo = { nome: nomeFinal, url: base64, tipo: tipoFinal, de: 'Voce', hora }
      setAnexos(p => [...p, anexo])
      send('anexo', { nome: nomeFinal, url: base64, tipo: tipoFinal })
      if (!chatAberto) { setChatAberto(true); setNaoLidas(0) }
    } catch (err) {
      log.error('Erro ao enviar anexo:', err)
      notificar('Não foi possível enviar o anexo. Tente de novo.', 'erro')
    }
    setEnviandoAnexo(false)
  }

  const enviarChat = () => {
    if (!msgInput.trim()) return
    const msg = msgInput.trim(); setMsgInput('')
    setChat(p => [...p, { de: 'Voce', msg, hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) }])
    send('chat', msg)
  }

  //  TELAS 

  useEffect(() => {
    if (tela === 'chamada' || tela === 'precall') {
      if (localRef.current && streamRef.current) {
        localRef.current.srcObject = streamRef.current
      }
    }
  }, [tela])

  // Conecta stream ao video na precall
  useEffect(() => {
    if (tela === 'precall' && localRef.current && streamRef.current) {
      localRef.current.srcObject = streamRef.current
    }
  }, [tela])

  useEffect(() => {
    if (tela === 'precall' && !demoRef.current) carregarDispositivos()
  }, [tela])


  // ── Painel ao lado do vídeo (prontuário, chat, pessoas) ────────────────────
  // `chatAberto` continua sendo a fonte de verdade de "chat visível" (usado nos
  // handlers); `abaPainel` só controla qual aba do painel está aberta.
  const [abaPainel, setAbaPainel] = useState<AbaPainel | null>(null)
  const [linkCopiado, setLinkCopiado] = useState(false)

  useEffect(() => {
    if (chatAberto) setAbaPainel('chat')
  }, [chatAberto])

  // Mensagens que chegam com o chat visível não contam como não lidas
  useEffect(() => {
    if (abaPainel === 'chat' && naoLidas > 0) setNaoLidas(0)
  }, [abaPainel, naoLidas])

  const selecionarAba = (a: AbaPainel) => {
    setAbaPainel(a)
    setChatAberto(a === 'chat')
    if (a === 'chat') setNaoLidas(0)
  }
  const fecharPainel = () => { setAbaPainel(null); setChatAberto(false) }

  const linkDaSala = () => window.location.origin + window.location.pathname
  const copiarLink = () => {
    copiarTexto(linkDaSala(), 'Link copiado', 'Não foi possível copiar. Copie o endereço desta página.').then(ok => {
      if (ok) { setLinkCopiado(true); setTimeout(() => setLinkCopiado(false), 2000) }
    })
  }

  // Mesmo envio de WhatsApp da tela Teleconsulta, só quando o médico toca no botão
  const avisarNoWhatsApp = async () => {
    if (demoRef.current) { avisoDemo('Demonstração: nenhuma mensagem foi enviada.'); return }
    const r = await fetch('/api/whatsapp/enviar', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ telefone: pacienteSala.telefone, texto: textoSalaAberta(pacienteSala.nome, nomeMedicoDaSala || medicoSala.nome, linkDaSala()), medico_id: sala?.medico_id || medicoSala.id }),
    }).catch(() => null)
    const d = r ? await r.json().catch(() => ({})) : {}
    if (r?.ok && !d.error) notificar('Aviso enviado no WhatsApp')
    else notificar('O WhatsApp não enviou. Copie o link e mande para o paciente.', 'erro')
  }

  const sair = () => {
    if (papelRef.current !== 'paciente') { encerrar(); return }
    clearInterval(timerRef.current)
    telaRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current?.getTracks().forEach(t => t.stop()); pcRef.current?.close(); channelRef.current?.unsubscribe()
    setSaiu(true); setTela('encerrada_paciente')
  }

  //  DEMONSTRAÇÃO (?demo=1): sem rede e sem câmera. ?papel=paciente e ?estado=espera|chamada|semvideo|oscilando|caiu|encerrada
  function abrirDemo() {
    demoRef.current = true; setDemo(true)
    const q = new URLSearchParams(window.location.search)
    const papel = q.get('papel') === 'paciente' ? 'paciente' : 'medico', estado = q.get('estado')
    const pac = pacienteDemo('demo-pac-6')!
    papelRef.current = papel
    setIsMedico(papel === 'medico')
    setPacienteSala(papel === 'medico' ? pac : { id: pac.id, nome: pac.nome })
    if (papel === 'medico') setMedicoSala(MEDICO_DEMO)
    setNomeMedicoDaSala(MEDICO_DEMO.nome)
    const h = new Date(); h.setMinutes(h.getMinutes() < 30 ? 30 : 60, 0, 0)
    setHorario(h.toISOString())
    setSala({ sala_id, paciente_id: pac.id, titulo: 'Teleconsulta' })
    if (estado === 'encerrada') {
      if (papel === 'paciente') setTela('encerrada_paciente')
      else { setTimer(754); setTranscrição(FALAS_DEMO.join('\n')); encerrarDemo() }
    } else if (estado) entrarDemo(estado)
    else iniciarEspera()
  }
  function entrarDemo(estado?: string) {
    const medico = papelRef.current === 'medico'
    setTela('chamada'); setEntrando(false); setSalaAbertaEm(Date.now()); setGravandoDemo(medico)
    if (estado === 'espera') return
    const conectar = () => {
      setRemoteConectado(true)
      timerRef.current = setInterval(() => setTimer(t => t + 1), 1000)
      if (estado === 'semvideo') setRemotoSemVideo(true)
      if (estado === 'oscilando' || estado === 'caiu') setConexao(estado)
      if (!medico) return
      setAutorizadoEm(new Date().toISOString())
      setChat([{ de: 'Paciente', msg: TEXTO_AUTORIZOU, hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) }]); setNaoLidas(1)
      let i = 0
      const falas = setInterval(() => { i++; setTranscrição(FALAS_DEMO.slice(0, i).join('\n')); if (i >= FALAS_DEMO.length) clearInterval(falas) }, 1400)
      paraDemoRef.current = () => { clearInterval(falas); clearInterval(timerRef.current) }
    }
    if (estado) conectar()
    else { const t = setTimeout(conectar, 4500); paraDemoRef.current = () => clearTimeout(t) }
  }
  function encerrarDemo() {
    paraDemoRef.current(); clearInterval(timerRef.current)
    setTela('encerrado'); setProcessando(true)
    const t = setTimeout(() => { setProntuarioData(prontuarioDemo(FALAS_DEMO.join('\n'))); setProcessando(false) }, 1500)
    paraDemoRef.current = () => clearTimeout(t)
  }

  //  TELAS
  const hora = horario ? new Date(horario).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : null
  const nomeMedico = medicoSala?.nome || nomeMedicoDaSala

  if (tela === 'carregando') return <CarregandoSala />
  if (tela === 'erro') return <ErroSala titulo={erro?.titulo || 'A sala não abriu'} texto={erro?.texto || 'Tente de novo em instantes.'} onTentar={erro?.tentar ? () => window.location.reload() : undefined} />
  if (tela === 'encerrada_paciente') return (
    <EncerradaPaciente nome={pacienteSala?.nome} saiu={saiu} arquivos={anexos.filter(a => a.de !== 'Voce')} onVoltar={() => window.location.reload()} />
  )
  if (tela === 'encerrado') return (
    <EncerradaMedico paciente={pacienteSala?.nome} pacienteId={sala?.paciente_id} tempo={timer} transcricao={transcricao} processando={processando} falhou={falhaProntuario}
      prontuario={prontuarioData} onCampo={(c, v) => { camposRef.current[c] = v }} onTentar={() => gerarProntuario(transcricao)} salvando={salvando} salvo={salvado} onSalvar={salvarProntuario} />
  )
  if (tela === 'precall') return (
    <AntesDeEntrar medico={isMedico} demo={demo} paciente={pacienteSala?.nome} nomeMedico={nomeMedico} hora={hora} videoRef={esperaRef}
      micOn={micOn} camOn={camOn} onMic={toggleMic} onCam={toggleCam} micPronto={micOkEspera} nivel={micVol}
      audios={audioInputs} videos={videoInputs} audioId={audioInputId} videoId={videoInputId} onAparelho={trocarAparelho}
      autorizou={autorizou} onAutorizou={setAutorizou} entrando={entrando} onEntrar={entrarNaChamada} />
  )

  const podeAvisar = isMedico && !!pacienteSala?.telefone && !!medicoSala?.id
  return (
    <>
      <Chamada medico={isMedico} demo={demo} paciente={pacienteSala?.nome} nomeMedico={nomeMedico} hora={hora} telefone={isMedico ? pacienteSala?.telefone : null}
        remotoRef={remoteRef} localRef={localRef} conectado={remoteConectado} remotoSemVideo={remotoSemVideo} conexao={conexao} abertaEm={salaAbertaEm} tempo={timer} gravando={gravando}
        micOn={micOn} camOn={camOn} compartilhando={compartilhando} naoLidas={naoLidas} linkCopiado={linkCopiado}
        onMic={toggleMic} onCam={toggleCam} onTela={alternarTela} onEncerrar={sair} onCopiarLink={copiarLink}
        onAvisar={podeAvisar ? avisarNoWhatsApp : undefined} onEntrarDeNovo={entrarDeNovo} avisosIA={modoPerfeita && isMedico ? toastsIA : []}
        painel={{
          medico: isMedico, aba: abaPainel, onAba: selecionarAba, onFechar: fecharPainel,
          gravando, onGravar: toggleGravação, autorizado: !!autorizadoEm, erroGravacao: motor.erro,
          sugestoesLigadas: modoPerfeita, onSugestoes: setModoPerfeita, analisando: carregandoSugestoes, insights: mensagensIA, listaIARef: chatIARef,
          transcricao, onMemed: () => (demo ? avisoDemo('Demonstração: a Memed não é aberta.') : setMemedAberto(true)), memedPronto: !!medicoSala && !!pacienteSala,
          chat, anexos, texto: msgInput, onTexto: setMsgInput, onEnviar: enviarChat, onArquivo: enviarAnexo, enviandoArquivo: enviandoAnexo, fimRef: endRef,
          voce: (isMedico ? medicoSala?.nome : pacienteSala?.nome) || 'Você', outro: (isMedico ? pacienteSala?.nome : nomeMedico) || (isMedico ? 'Paciente' : 'Médico'),
          conectado: remoteConectado, micOn, linkCopiado, onCopiarLink: copiarLink,
        }} />
      {memedAberto && medicoSala && pacienteSala && (
        <MemedPrescricao
          medicoId={medicoSala.id}
          paciente={{
            id: pacienteSala.id,
            nome: pacienteSala.nome,
            cpf: pacienteSala.cpf,
            data_nascimento: pacienteSala.data_nascimento,
            sexo: pacienteSala.sexo,
            telefone: pacienteSala.telefone,
            email: pacienteSala.email,
            endereco: pacienteSala.endereco,
          }}
          onClose={() => setMemedAberto(false)}
          onPrescricaoGerada={(dados: any) => {
            // Salva prescricao no banco (Memed compliance)
            fetch('/api/prescricoes', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                paciente_id: pacienteSala?.id,
                medico_id: medicoSala?.id,
                clinica_id: medicoSala?.clinica_id || null,
                dados_memed: dados,
              }),
            }).then(r => { if (!r.ok) throw new Error('prescricoes ' + r.status) })
              .catch((err: any) => { log.error('Erro ao salvar prescricao:', err); notificar('A receita foi feita na Memed, mas não ficou guardada na ficha.', 'erro') })
          }}
        />
      )}
    </>
  )
}
