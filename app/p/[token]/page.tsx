'use client'
/**
 * Portal do paciente: link pessoal enviado pela clínica (sem login, sem instalar nada).
 * Próxima consulta (confirmar, pedir para remarcar, "Cheguei" ou entrar na teleconsulta), formulários,
 * orçamentos, documentos, envio de exames e retorno previsto. Celular primeiro: letras e botões grandes.
 */
import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { AcaoAzul, LinkAzul } from '@/components/azul'
import { Camera, ChevronRight, CircleCheck, FileText, Hand, MapPin, MessageCircle, Phone, Upload, Video } from '@/components/icones'
import { CascaPublica, Spinner } from '@/components/publico/CascaPublica'
import { Button, Chip, Field, Icon, Textarea } from '@/components/ui'
import { ehDemo } from '@/lib/demo'
import { supabase } from '@/lib/supabase'
import { CartaoOrcamento } from './CartaoOrcamento'
import { portalDemo } from './demo'
import { AvisoPortal, GRANDE, Secao } from './pecas'
import { TZ, type Portal } from './tipos'

const diaSemana = (d: Date) => d.toLocaleDateString('pt-BR', { weekday: 'long', timeZone: TZ })
const dataLonga = (d: Date) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', timeZone: TZ })
const hora = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: TZ })
const mesAno = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
const ehHoje = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: TZ }) === new Date().toLocaleDateString('en-CA', { timeZone: TZ })
const soDigitos = (s: string | null) => String(s || '').replace(/\D/g, '')

const PERIODOS = ['Manhã', 'Tarde', 'Noite']
const QUANDO = ['Esta semana', 'Próxima semana', 'Daqui a 15 dias']

export default function PortalPaciente() {
  const { token } = useParams() as { token: string }
  const [dados, setDados] = useState<Portal | null>(null)
  const demo = token === 'demo' && ehDemo()
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'invalido' | 'erro'>('carregando')
  const [enviando, setEnviando] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [remarcar, setRemarcar] = useState(false)
  const [periodo, setPeriodo] = useState<string | null>(null)
  const [quando, setQuando] = useState<string | null>(null)
  const [obs, setObs] = useState('')
  const [checkin, setCheckin] = useState<{ senha: string | null; tv?: boolean; na_frente?: number } | null>(null)
  const [enviandoArq, setEnviandoArq] = useState<string | null>(null)
  const [avisoArq, setAvisoArq] = useState<string | null>(null)
  const [avisoDoc, setAvisoDoc] = useState<string | null>(null)

  async function post(corpo: any) {
    const r = await fetch(`/api/portal/${token}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    const j = r.headers.get('content-type')?.includes('json') ? await r.json().catch(() => ({})) : null
    if (!r.ok) throw new Error(j?.erro || 'Não deu certo agora. Tente de novo.')
    return { r, j }
  }

  /** Envia direto do celular para o armazenamento da clínica (URL assinada), um arquivo por vez. */
  async function enviarArquivos(lista: FileList | null) {
    if (!lista?.length) return
    if (demo) { setAvisoArq('Demonstração: nenhum arquivo foi enviado.'); return }
    setAvisoArq(null)
    for (const f of Array.from(lista)) {
      setEnviandoArq(f.name)
      try {
        const { j } = await post({ acao: 'upload', nome: f.name, tipo: f.type || 'application/octet-stream', tamanho: f.size })
        const { error } = await supabase.storage.from('paciente-anexos').uploadToSignedUrl(j.caminho, j.token, f, { contentType: f.type })
        if (error) throw new Error('O envio falhou. Confira sua internet e tente de novo.')
        await post({ acao: 'upload_ok', anexo_id: j.id })
      } catch (e: any) { setAvisoArq(`${f.name}: ${e.message}`); break }
    }
    setEnviandoArq(null)
    carregar()
  }

  async function abrirDocumento(id: string) {
    if (demo) { setAvisoDoc('Demonstração: este documento não abre.'); return }
    setAvisoDoc(null)
    const janela = window.open('', '_blank')
    try {
      const { r } = await post({ acao: 'documento', documento_id: id })
      const html = await r.text()
      if (janela) { janela.document.write(html); janela.document.close() }
    } catch (e: any) { janela?.close(); setAvisoDoc(e.message) }
  }

  const carregar = useCallback(async () => {
    if (demo) { setDados(d => d || portalDemo()); setEstado('ok'); return }
    try {
      const r = await fetch(`/api/portal/${token}`, { cache: 'no-store' })
      if (r.status === 404) { setEstado('invalido'); return }
      if (!r.ok) throw new Error()
      const j: Portal = await r.json()
      setDados(j)
      if (j.proxima?.checkin) setCheckin(j.proxima.checkin)
      if (j.orcamentos?.some(o => o.status === 'enviado')) fetch(`/api/portal/${token}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'orcamentos_vistos' }) }).catch(() => {})
      setEstado('ok')
    } catch { setEstado('erro') }
  }, [token, demo])
  useEffect(() => { carregar() }, [carregar])

  async function acao(nome: 'confirmar' | 'remarcar' | 'checkin', extra: Record<string, string> = {}) {
    if (!dados?.proxima) return
    if (demo) {
      if (nome === 'checkin') setCheckin({ senha: 'C012', tv: true })
      else setDados({ ...dados, proxima: { ...dados.proxima, confirmada: nome === 'confirmar', remarcar_pedido: nome === 'remarcar' } })
      setRemarcar(false)
      return
    }
    setEnviando(nome); setAviso(null)
    try {
      const r = await fetch(`/api/portal/${token}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: nome, agendamento_id: dados.proxima.id, ...extra }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setAviso(j.erro || 'Não deu certo agora. Tente de novo.'); return }
      if (nome === 'checkin') setCheckin({ senha: j.senha, tv: j.tv, na_frente: j.na_frente })
      if (nome === 'remarcar') setRemarcar(false)
      await carregar()
    } catch { setAviso('Sem conexão. Confira sua internet e tente de novo.') }
    finally { setEnviando(null) }
  }

  if (estado === 'carregando') return <CascaPublica largura={520}><div role="status" aria-label="Carregando" style={{ display: 'grid', placeItems: 'center', padding: 60 }}><Spinner tamanho={28} /></div></CascaPublica>

  if (estado !== 'ok' || !dados) {
    const inv = estado === 'invalido'
    return (
      <CascaPublica largura={520}>
        <main style={{ maxWidth: 520, margin: '0 auto' }}>
          <Secao titulo={inv ? 'Este link não vale mais' : 'O portal não carregou'} texto={inv ? 'Por segurança, os links do portal têm prazo. Peça um novo à clínica.' : 'Confira sua internet e tente de novo.'}>
            {!inv && <Button size="lg" block style={GRANDE} onClick={() => { setEstado('carregando'); carregar() }}>Tentar de novo</Button>}
          </Secao>
        </main>
      </CascaPublica>
    )
  }

  const { clinica, paciente, proxima, formularios, retorno } = dados
  const d = proxima ? new Date(proxima.data_hora) : null
  const hoje = d ? ehHoje(d) : false
  const tel = soDigitos(clinica.telefone)
  const whats = tel ? `https://wa.me/${tel.length <= 11 ? '55' + tel : tel}` : null
  const semData = !proxima || !d
  const podeConfirmar = !!proxima && !proxima.confirmada && !proxima.remarcar_pedido
  const chegada = !!proxima && (proxima.teleconsulta ? hoje : proxima.pode_checkin)

  return (
    <CascaPublica clinica={{ nome: clinica.nome, logo_url: clinica.logo_url }} largura={520}>
      <main style={{ maxWidth: 520, margin: '0 auto', display: 'grid', gap: 14, gridTemplateColumns: 'minmax(0,1fr)' }}>
        {/* Boas-vindas e próxima consulta */}
        <section className="az" style={{ minHeight: 0, padding: 24, borderRadius: 24, gap: 20 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 17, fontWeight: 500 }}>Olá{paciente.primeiro_nome ? `, ${paciente.primeiro_nome}` : ''}</h1>
            {semData ? <>
              <div style={TITULO}>Nenhuma consulta marcada</div>
              <div style={{ marginTop: 10 }}>Quando quiser marcar, é só falar com a clínica.</div>
            </> : <>
              <div style={TITULO}>{hoje ? 'Sua consulta é hoje' : `Sua consulta é ${diaSemana(d)}`}, às {hora(d)}</div>
              <div style={{ marginTop: 10 }}>{dataLonga(d)}{proxima.medico ? `, com ${proxima.medico}` : ''}{proxima.especialidade ? ` (${proxima.especialidade.toLowerCase()})` : ''}</div>
            </>}
          </div>

          {!semData && (proxima.teleconsulta ? <div style={LINHA}><Icon icon={Video} size={18} style={{ flexShrink: 0 }} />Por vídeo, no celular ou no computador</div>
            : clinica.endereco ? <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clinica.endereco)}`} target="_blank" rel="noreferrer" style={{ ...LINHA, color: '#fff' }}><Icon icon={MapPin} size={18} style={{ flexShrink: 0, marginTop: 2 }} /><span>{clinica.endereco}. Abrir no mapa</span></a> : null)}

          {!semData && <div aria-live="polite" style={{ display: 'grid', gap: 10 }}>
            {aviso && !remarcar && <div role="alert" className="az-aviso">{aviso}</div>}
            {checkin ? (
              <div>
                <div style={LINHA}><Icon icon={CircleCheck} size={18} style={{ flexShrink: 0 }} />Pronto, avisamos a recepção.{checkin.senha && ' Sua senha é'}</div>
                {checkin.senha && <div style={{ fontSize: 72, lineHeight: 1.1, fontWeight: 500, letterSpacing: '-.05em', fontVariantNumeric: 'tabular-nums' }}>{checkin.senha}</div>}
                <div style={checkin.senha ? undefined : { marginTop: 10 }}>{checkin.tv ? (checkin.senha ? 'Ela aparece na TV da sala de espera quando for a sua vez.' : 'Seu nome aparece na TV da sala de espera quando for a sua vez.') : 'Fique por perto: a equipe chama você quando for a sua vez.'}{checkin.na_frente !== undefined ? ` ${checkin.na_frente === 0 ? 'Você é o próximo.' : `${checkin.na_frente} ${checkin.na_frente === 1 ? 'pessoa' : 'pessoas'} na sua frente.`}` : ''}</div>
              </div>
            ) : <>
              {proxima.confirmada && <div style={LINHA}><Icon icon={CircleCheck} size={18} style={{ flexShrink: 0 }} />Presença confirmada</div>}
              {proxima.remarcar_pedido && <div style={LINHA}><Icon icon={CircleCheck} size={18} style={{ flexShrink: 0, marginTop: 2 }} />A recepção recebeu seu pedido e vai falar com você sobre o novo horário.</div>}
              {chegada && (proxima.teleconsulta
                ? <AcaoAzul tom="branca" larga icone={Video} style={CENTRO} onClick={() => window.open(proxima.teleconsulta!, '_blank')}>Entrar na consulta</AcaoAzul>
                : <AcaoAzul tom="branca" larga icone={Hand} style={CENTRO} disabled={!!enviando} onClick={() => acao('checkin')}>{enviando === 'checkin' ? 'Avisando…' : 'Cheguei na clínica'}</AcaoAzul>)}
              {podeConfirmar && <AcaoAzul tom={chegada ? 'translucida' : 'branca'} larga style={CENTRO} disabled={!!enviando} onClick={() => acao('confirmar')}>{enviando === 'confirmar' ? 'Confirmando…' : 'Confirmar presença'}</AcaoAzul>}
              {!remarcar && !proxima.remarcar_pedido && <LinkAzul style={{ textAlign: 'center' }} disabled={!!enviando} onClick={() => setRemarcar(true)}>Preciso remarcar</LinkAzul>}
            </>}
          </div>}
        </section>

        {remarcar && !checkin && (
          <Secao titulo="Qual horário fica melhor?" texto="Sua consulta continua marcada até a recepção confirmar o novo horário.">
            <div role="group" aria-label="Período" style={CHIPS}>{PERIODOS.map(p => <Chip key={p} ativo={periodo === p} style={CHIP} onClick={() => setPeriodo(periodo === p ? null : p)}>{p}</Chip>)}</div>
            <div role="group" aria-label="Quando" style={CHIPS}>{QUANDO.map(q => <Chip key={q} ativo={quando === q} style={CHIP} onClick={() => setQuando(quando === q ? null : q)}>{q}</Chip>)}</div>
            <Field label="Quer avisar mais alguma coisa? (opcional)"><Textarea rows={2} value={obs} onChange={e => setObs(e.target.value)} aria-label="Quer avisar mais alguma coisa?" style={{ fontSize: 16 }} /></Field>
            {aviso && <AvisoPortal>{aviso}</AvisoPortal>}
            <div style={{ display: 'grid', gap: 8 }}>
              <Button size="lg" block style={GRANDE} disabled={!!enviando} onClick={() => acao('remarcar', { preferencia: [periodo, quando, obs.trim()].filter(Boolean).join(', ') })}>{enviando === 'remarcar' ? 'Enviando…' : 'Pedir novo horário'}</Button>
              <Button size="lg" block variant="ghost" style={GRANDE} onClick={() => setRemarcar(false)}>Manter como está</Button>
            </div>
          </Secao>
        )}

        {formularios.length > 0 && (
          <Secao titulo="Antes da consulta" texto="Suas respostas ajudam o médico a se preparar.">
            {formularios.map(f => <a key={f.url} href={f.url} style={ITEM}><span style={{ flex: 1, minWidth: 0 }}>{f.nome}<span style={SUB}>Responder agora</span></span><Icon icon={ChevronRight} size={18} color="var(--icone)" /></a>)}
          </Secao>
        )}

        {dados.orcamentos?.map(o => <CartaoOrcamento key={o.id} o={o} token={token} demo={demo} aoResponder={r => {
          if (!demo) { carregar(); return }
          setDados({ ...dados, orcamentos: dados.orcamentos.map(x => x.id === o.id ? { ...x, status: r.resposta === 'aprovar' ? 'aprovado' : 'recusado', aceito_por: r.nome, condicao_escolhida: r.condicao, respondido_em: new Date().toISOString() } : x) })
        }} />)}

        {dados.documentos?.length > 0 && (
          <Secao titulo="Seus documentos">
            {dados.documentos.map(doc => <button key={doc.id} type="button" onClick={() => abrirDocumento(doc.id)} style={ITEM}><Icon icon={FileText} size={20} color="var(--icone)" /><span style={{ flex: 1, minWidth: 0 }}>{doc.titulo}<span style={SUB}>{new Date(doc.criado_em).toLocaleDateString('pt-BR', { timeZone: TZ })}</span></span><Icon icon={ChevronRight} size={18} color="var(--icone)" /></button>)}
            {avisoDoc && <AvisoPortal>{avisoDoc}</AvisoPortal>}
          </Secao>
        )}

        <Secao titulo="Enviar exames" texto="Mande fotos ou PDFs de exames, pedidos e receitas. O médico vê antes da consulta.">
          <style dangerouslySetInnerHTML={{ __html: '.portal-envio { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 52px; box-sizing: border-box; padding: 0 12px; border: 1px solid var(--contorno); border-radius: 14px; background: #fff; font-size: 15px; font-weight: 500; cursor: pointer; } .portal-envio:hover { background: var(--apagado); } .portal-envio:focus-within { outline: 2px solid var(--azul); outline-offset: 2px; } .portal-envio input { position: absolute; width: 1px; height: 1px; opacity: 0; }' }} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 10 }}>
            <label className="portal-envio"><Icon icon={Camera} size={18} />Tirar foto<input type="file" accept="image/*" capture="environment" disabled={!!enviandoArq} onChange={e => { enviarArquivos(e.target.files); e.target.value = '' }} /></label>
            <label className="portal-envio"><Icon icon={Upload} size={18} />Arquivo<input type="file" aria-label="Escolher arquivo" accept="image/*,application/pdf" multiple disabled={!!enviandoArq} onChange={e => { enviarArquivos(e.target.files); e.target.value = '' }} /></label>
          </div>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--texto-2)' }}>JPG, PNG ou PDF, até 15 MB cada.</p>
          <div aria-live="polite" style={{ display: enviandoArq ? 'flex' : 'none', alignItems: 'center', gap: 8, fontSize: 14.5, color: 'var(--texto-2)' }}>{enviandoArq && <><Spinner tamanho={16} /><span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>Enviando {enviandoArq}</span></>}</div>
          {avisoArq && <AvisoPortal>{avisoArq}</AvisoPortal>}
          {dados.anexos?.length > 0 && <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>{dados.anexos.map(a => <li key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14.5 }}><Icon icon={CircleCheck} size={17} color="var(--ok)" style={{ flexShrink: 0 }} /><span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.nome_arquivo}</span><span style={{ color: 'var(--texto-2)' }}>Enviado</span></li>)}</ul>}
        </Secao>

        {retorno && (
          <Secao titulo="Seu retorno" texto={`Previsto para ${mesAno(retorno.data_prevista)}.`}>
            {whats && <Button size="lg" block variant="secondary" icon={MessageCircle} style={GRANDE} onClick={() => window.open(`${whats}?text=${encodeURIComponent(`Olá. Quero marcar meu retorno${paciente.primeiro_nome ? ` (${paciente.primeiro_nome})` : ''}.`)}`, '_blank')}>Marcar pelo WhatsApp</Button>}
          </Secao>
        )}

        {tel && (
          <Secao titulo="Falar com a clínica">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Button size="lg" variant="secondary" icon={MessageCircle} style={GRANDE} onClick={() => window.open(whats!, '_blank')}>WhatsApp</Button>
              <Button size="lg" variant="secondary" icon={Phone} style={GRANDE} onClick={() => { location.href = `tel:${tel}` }}>Ligar</Button>
            </div>
          </Secao>
        )}
        <p style={{ fontSize: 13, color: 'var(--texto-2)', textAlign: 'center', lineHeight: 1.5, margin: '2px 12px 0' }}>Este link é pessoal, não compartilhe. Seus dados são usados só para o seu atendimento, conforme a LGPD.</p>
      </main>
    </CascaPublica>
  )
}

const TITULO: React.CSSProperties = { marginTop: 8, fontSize: 32, lineHeight: 1.12, fontWeight: 500, letterSpacing: '-.035em', textWrap: 'balance' as any }
const LINHA: React.CSSProperties = { display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 15.5 }
const CENTRO: React.CSSProperties = { justifyContent: 'center', height: 58 }
const CHIPS: React.CSSProperties = { display: 'flex', gap: 8, flexWrap: 'wrap' }
const CHIP: React.CSSProperties = { minHeight: 42, padding: '0 16px', fontSize: 15 }
const ITEM: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, width: '100%', boxSizing: 'border-box', minHeight: 60, padding: '10px 14px', borderRadius: 14, border: '1px solid var(--contorno)', background: '#fff', color: 'var(--texto)', font: 'inherit', fontSize: 15.5, fontWeight: 500, textAlign: 'left', textDecoration: 'none', cursor: 'pointer' }
const SUB: React.CSSProperties = { display: 'block', marginTop: 2, fontSize: 14, fontWeight: 400, color: 'var(--texto-2)' }
