'use client'
/**
 * Canais de atendimento: a clínica conecta WhatsApp, Instagram e Messenger sozinha,
 * pela janela oficial da Meta (sem copiar tokens).
 *
 *  - WhatsApp: "Cadastro incorporado" (Embedded Signup) → o servidor troca o código pelo
 *    token do negócio, inscreve o app no número e registra na Cloud API.
 *  - Instagram/Messenger: login da Meta → escolha da página → o servidor guarda o token
 *    da página e inscreve a página no webhook.
 *
 * ?demo=1 mostra canais de exemplo e não grava nada.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { CircleAlert } from '@/components/icones'
import { tokens as T } from '@/lib/design-tokens'
import { Badge, Button, Checkbox, EmptyState, Field, Modal, Select } from '@/components/ui'
import { Bloco, EsqueletoConfig, Painel } from '@/components/configuracoes/base'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { CanalIcone } from '@/app/chat/pecas'
import { ehDemo } from '@/lib/demo'

type Canal = 'whatsapp' | 'instagram' | 'messenger'
type Conectado = { id: string; canal: Canal; conta_id: string; nome: string | null; foto_url: string | null; status: string; erro: string | null; conectado_em: string | null; medico_id: string; detalhe?: { modo?: string | null; legado?: boolean } }
type Pagina = { id: string; nome: string; foto: string | null; instagram: { id: string; username: string; foto: string | null } | null }
type Estado = {
  canais: Conectado[]; medicos: { id: string; nome: string }[]; configurado: boolean
  app_id: string | null; config_whatsapp: string | null; config_paginas: string | null; instagram_login?: boolean; aviso?: string
}

const INFO: Record<Canal, { nome: string; descricao: string; requisito: string }> = {
  whatsapp: {
    nome: 'WhatsApp',
    descricao: 'Receba e responda pacientes em Mensagens, com a Sofia, confirmações e lembretes automáticos.',
    requisito: 'Já usa o WhatsApp Business no celular? Conecte o mesmo número: o app continua funcionando e as conversas aparecem aqui também.',
  },
  instagram: {
    nome: 'Instagram',
    descricao: 'As mensagens diretas do perfil da clínica chegam em Mensagens.',
    requisito: 'Precisa de uma conta profissional do Instagram, comercial ou de criador.',
  },
  messenger: {
    nome: 'Messenger',
    descricao: 'As mensagens da página do Facebook da clínica chegam em Mensagens.',
    requisito: 'Precisa ser administrador da página do Facebook da clínica.',
  },
}

const ESCOPOS_PAGINAS = 'pages_show_list,pages_messaging,pages_manage_metadata,pages_read_engagement,instagram_basic,instagram_manage_messages,business_management'

declare global { interface Window { FB?: any; fbAsyncInit?: () => void } }

let sdkCarregando: Promise<void> | null = null
function carregarSdkMeta(appId: string): Promise<void> {
  if (window.FB) return Promise.resolve()
  if (sdkCarregando) return sdkCarregando
  sdkCarregando = new Promise((ok, falha) => {
    window.fbAsyncInit = () => {
      window.FB.init({ appId, autoLogAppEvents: true, xfbml: false, version: 'v26.0' })
      ok()
    }
    const s = document.createElement('script')
    s.src = 'https://connect.facebook.net/pt_BR/sdk.js'
    s.async = true; s.defer = true; s.crossOrigin = 'anonymous'
    s.onerror = () => { sdkCarregando = null; falha(new Error('Não foi possível carregar o login da Meta. Desative bloqueadores de anúncio e tente de novo.')) }
    document.body.appendChild(s)
  })
  return sdkCarregando
}

const DEMO: Estado = {
  configurado: true, app_id: 'demo', config_whatsapp: 'demo', config_paginas: null, instagram_login: true,
  medicos: [{ id: 'demo-medico', nome: 'Dra. Helena Duarte' }, { id: 'demo-medico-2', nome: 'Dr. Marcos Vieira' }],
  canais: [
    { id: 'c1', canal: 'whatsapp', conta_id: '1', nome: '+55 11 98765-4321', foto_url: null, status: 'ativo', erro: null, conectado_em: new Date(Date.now() - 12 * 864e5).toISOString(), medico_id: 'demo-medico' },
    { id: 'c2', canal: 'instagram', conta_id: '2', nome: '@clinicabemviver', foto_url: null, status: 'ativo', erro: null, conectado_em: new Date(Date.now() - 3 * 864e5).toISOString(), medico_id: 'demo-medico' },
  ],
}

export default function ConectarCanais() {
  const demo = useMemo(() => ehDemo(), [])
  const [estado, setEstado] = useState<Estado | null>(null)
  const [erroCarga, setErroCarga] = useState('')
  const [medicoId, setMedicoId] = useState('')
  const [ocupado, setOcupado] = useState<Canal | null>(null)
  const [guiaWhatsApp, setGuiaWhatsApp] = useState(false)
  const [paginas, setPaginas] = useState<{ token: string; lista: Pagina[]; foco: Canal } | null>(null)

  const carregar = useCallback(async () => {
    if (demo) { setEstado(DEMO); setMedicoId('demo-medico'); return }
    try {
      const r = await fetch('/api/canais')
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || 'Falha ao carregar')
      setEstado(j)
      setMedicoId(m => m || j.medicos?.[0]?.id || '')
    } catch (e: any) { setErroCarga(e.message) }
  }, [demo])
  useEffect(() => { carregar() }, [carregar])

  // Volta do login do Instagram (?conectado=instagram&conta=@x ou ?erro=…)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const ok = q.get('conectado'), erro = q.get('erro')
    if (!ok && !erro) return
    if (ok === 'instagram') notificar(`Instagram ${q.get('conta') || ''} conectado`.trim())
    if (erro) notificar(erro, 'erro')
    for (const k of ['conectado', 'conta', 'erro']) q.delete(k)
    window.history.replaceState({}, '', window.location.pathname + (q.toString() ? '?' + q : ''))
  }, [])

  const conectadosDe = (c: Canal) => (estado?.canais || []).filter(x => x.canal === c)
  const nomeMedico = (id: string) => estado?.medicos.find(m => m.id === id)?.nome

  // ── WhatsApp: cadastro incorporado ──────────────────────────────────────
  async function conectarWhatsApp(modo: 'coexistencia' | 'novo') {
    if (demo) { notificar(modo === 'coexistencia' ? 'Demonstração: abriria a janela da Meta para conectar o WhatsApp Business do celular' : 'Demonstração: abriria a janela oficial da Meta para escolher o número', 'info'); return }
    if (!estado?.app_id || !estado.config_whatsapp) { notificar('Conexão do WhatsApp ainda não liberada para esta conta', 'erro'); return }
    setOcupado('whatsapp')
    try {
      await carregarSdkMeta(estado.app_id)
      let sessao: { phone_number_id?: string; waba_id?: string } | null = null
      let cancelado: string | null = null
      const ouvir = (ev: MessageEvent) => {
        if (!/facebook\.com$/.test(new URL(ev.origin).hostname)) return
        try {
          const d = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data
          if (d?.type !== 'WA_EMBEDDED_SIGNUP') return
          if (String(d.event).startsWith('FINISH')) sessao = d.data
          else if (d.event === 'CANCEL') cancelado = d.data?.current_step || 'cancelado'
          else if (d.event === 'ERROR') cancelado = d.data?.error_message || 'erro'
        } catch { /* outras mensagens */ }
      }
      window.addEventListener('message', ouvir)
      const code: string | null = await new Promise(ok => {
        window.FB.login((r: any) => ok(r?.authResponse?.code || null), {
          config_id: estado.config_whatsapp, response_type: 'code', override_default_response_type: true,
          // A versão (v4) vem da configuração criada no painel da Meta — sessionInfoVersion era
          // da v2/v3 (descontinuadas em 15/10/2026) e fazia a Meta ignorar o featureType.
          // whatsapp_business_app_onboarding = coexistência: o número continua no app
          // WhatsApp Business do celular (a Meta manda uma mensagem no app para confirmar).
          extras: modo === 'coexistencia'
            ? { setup: {}, featureType: 'whatsapp_business_app_onboarding' }
            : { setup: {} },
        })
      })
      // os dados do número às vezes chegam logo depois do login
      for (let i = 0; i < 20 && code && !sessao && !cancelado; i++) await new Promise(r => setTimeout(r, 150))
      window.removeEventListener('message', ouvir)
      const s = sessao as { phone_number_id?: string; waba_id?: string } | null
      // Coexistência (FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING) traz só o waba_id; o servidor acha o número
      if (!code || !s?.waba_id || (!s.phone_number_id && modo !== 'coexistencia')) {
        notificar(cancelado && cancelado !== 'cancelado' ? `A Meta interrompeu a conexão: ${cancelado}` : 'Conexão cancelada antes de terminar', cancelado ? 'erro' : 'info')
        return
      }
      const r = await fetch('/api/canais/meta/whatsapp', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, waba_id: s.waba_id, phone_number_id: s.phone_number_id, medico_id: medicoId, modo }),
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error)
      notificar(j.coexistencia ? `WhatsApp ${j.numero} conectado. Ele continua funcionando no celular também.` : `WhatsApp ${j.numero} conectado`)
      carregar()
    } catch (e: any) {
      notificar(e?.message || 'Não foi possível conectar o WhatsApp', 'erro')
    } finally { setOcupado(null) }
  }

  // ── Instagram: login direto pelo Instagram (sai e volta para esta tela) ──
  function entrarComInstagram() {
    if (demo) { notificar('Demonstração: abriria o login do Instagram', 'info'); return }
    setOcupado('instagram')
    window.location.href = '/api/canais/instagram/iniciar' + (medicoId ? `?medico_id=${encodeURIComponent(medicoId)}` : '')
  }

  // ── Instagram / Messenger: login → escolher a página ───────────────────
  async function conectarPagina(foco: Canal) {
    if (demo) {
      setPaginas({ token: 'demo', foco, lista: [
        { id: 'p1', nome: 'Clínica Bem Viver', foto: null, instagram: { id: 'i1', username: 'clinicabemviver', foto: null } },
        { id: 'p2', nome: 'Dra. Helena Duarte, clínica médica', foto: null, instagram: null },
      ] })
      return
    }
    if (!estado?.app_id) { notificar('Conexão com a Meta ainda não liberada para esta conta', 'erro'); return }
    setOcupado(foco)
    try {
      await carregarSdkMeta(estado.app_id)
      const token: string | null = await new Promise(ok => {
        window.FB.login((r: any) => ok(r?.authResponse?.accessToken || null),
          estado.config_paginas ? { config_id: estado.config_paginas } : { scope: ESCOPOS_PAGINAS, auth_type: 'rerequest' })
      })
      if (!token) { notificar('Login na Meta cancelado', 'info'); return }
      const r = await fetch('/api/canais/meta/paginas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token_usuario: token }) })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error)
      if (!j.paginas?.length) { notificar('Nenhuma página do Facebook encontrada nesta conta. Você precisa ser administrador da página.', 'erro'); return }
      // Uma página só e pedido de Messenger: conecta direto, sem perguntar
      if (j.paginas.length === 1 && foco === 'messenger') {
        const r2 = await fetch('/api/canais/meta/conectar', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token_usuario: token, page_id: j.paginas[0].id, canais: ['messenger'], medico_id: medicoId }),
        })
        const j2 = await r2.json()
        if (!r2.ok) throw new Error(j2.error)
        notificar(`Página ${j2.pagina} conectada ao Messenger`)
        carregar()
        return
      }
      setPaginas({ token, lista: j.paginas, foco })
    } catch (e: any) {
      notificar(e?.message || 'Não foi possível entrar na Meta', 'erro')
    } finally { setOcupado(null) }
  }

  async function desconectar(c: Conectado) {
    const ok = await confirmar({
      titulo: `Desconectar ${c.nome || INFO[c.canal].nome}?`,
      mensagem: 'As mensagens deste canal deixam de chegar em Mensagens e a Sofia para de responder por ele. As conversas antigas continuam salvas.',
      confirmar: 'Desconectar', perigo: true,
    })
    if (!ok) return
    if (demo) { setEstado(e => e && { ...e, canais: e.canais.filter(x => x.id !== c.id) }); notificar('Demonstração: nada foi alterado', 'info'); return }
    const r = await fetch('/api/canais?id=' + c.id, { method: 'DELETE' })
    if (!r.ok) { notificar('Não foi possível desconectar. Confira a conexão e tente de novo.', 'erro'); return }
    notificar('Canal desconectado')
    carregar()
  }

  const cabecalho = { titulo: 'Canais', descricao: 'Conecte o WhatsApp, o Instagram e o Messenger da clínica. As janelas são oficiais da Meta e o Clinical 360 nunca vê a sua senha.' }
  if (erroCarga) return <Painel {...cabecalho}><EmptyState icon={CircleAlert} titulo="Os canais não carregaram" descricao={erroCarga} acao={<Button variant="secondary" onClick={() => { setErroCarga(''); carregar() }}>Tentar de novo</Button>} /></Painel>
  if (!estado) return <Painel {...cabecalho}><EsqueletoConfig /></Painel>

  const detalheDe = (c: Conectado) => c.status === 'erro' ? (c.erro || 'Conecte de novo para voltar a receber mensagens') : [
    c.canal === 'whatsapp' && c.detalhe?.modo === 'coexistencia_pendente' ? 'Aguardando a Meta confirmar o app do celular' : c.canal === 'whatsapp' && c.detalhe?.modo === 'coexistencia' ? 'No celular e no Clinical 360' : c.canal === 'whatsapp' && c.detalhe?.modo === 'cloud' ? 'Só no Clinical 360' : null,
    (estado.medicos.length > 1 && nomeMedico(c.medico_id)) || (c.conectado_em ? `desde ${new Date(c.conectado_em).toLocaleDateString('pt-BR')}` : 'configurado manualmente'),
  ].filter(Boolean).join(', ')

  return (
    <>
      <Painel {...cabecalho}>
        {estado.aviso && <p role="status" style={{ margin: 0, fontSize: 13.5, color: 'var(--atencao)' }}>{estado.aviso}</p>}
        {!estado.configurado && <p role="status" className="cfg-apoio">A conexão com a Meta está sendo ativada para a sua conta. Até lá, os botões de conectar ficam desligados.</p>}
        {estado.medicos.length > 1 && (
          <Field label="As novas conexões atendem" style={{ maxWidth: 352 }}>
            <Select aria-label="As novas conexões atendem" value={medicoId} onChange={e => setMedicoId(e.target.value)}>
              {estado.medicos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </Select>
          </Field>
        )}

        {(['whatsapp', 'instagram', 'messenger'] as Canal[]).map(canal => {
          const info = INFO[canal]
          const lista = conectadosDe(canal)
          const indisponivel = !estado.configurado || (canal === 'whatsapp' && !estado.config_whatsapp)
          return (
            <div key={canal} className="cfg-bloco" style={{ borderTop: '1px solid var(--linha)', paddingTop: 22, marginTop: 0 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                <CanalIcone canal={canal} size={32} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{info.nome}</h3>
                  <p className="cfg-apoio" style={{ marginTop: 2 }}>{info.descricao} {info.requisito}</p>
                </div>
              </div>

              {lista.length > 0 && (
                <div className="cfg-lista">
                  {lista.map(c => (
                    <div key={c.id} className="cfg-linha" style={{ flexWrap: 'wrap' }}>
                      <span className="corpo" style={{ flexBasis: 190 }}><span className="nome">{c.nome || c.conta_id}</span><small style={c.status === 'erro' ? { color: 'var(--erro)' } : undefined}>{detalheDe(c)}</small></span>
                      {c.status === 'erro' ? <Badge tone="danger" dot>Com problema</Badge> : <Badge tone="success" dot>Conectado</Badge>}
                      <button type="button" className="cfg-link" onClick={() => desconectar(c)} aria-label={`Desconectar ${c.nome || info.nome}`}>Desconectar</button>
                    </div>
                  ))}
                </div>
              )}

              <div className="cfg-acoes" style={{ gap: '8px 16px' }}>
                {ocupado === canal ? <Button variant="secondary" disabled>Aguardando a Meta</Button> : canal === 'whatsapp' ? (
                  <>
                    <Button variant={lista.length ? 'secondary' : 'primary'} disabled={indisponivel} onClick={() => setGuiaWhatsApp(true)}>
                      {lista.length ? 'Conectar outro número do celular' : 'Conectar o WhatsApp do celular'}
                    </Button>
                    {!indisponivel && <button type="button" className="cfg-link" onClick={() => conectarWhatsApp('novo')}>Usar um número novo, que não está no celular</button>}
                  </>
                ) : canal === 'instagram' && estado.instagram_login ? (
                  <>
                    <Button variant="secondary" onClick={entrarComInstagram}>{lista.length ? 'Conectar outra conta' : 'Entrar com Instagram'}</Button>
                    {estado.configurado && <button type="button" className="cfg-link" onClick={() => conectarPagina('instagram')}>Conectar pela página do Facebook</button>}
                  </>
                ) : (
                  <Button variant="secondary" disabled={indisponivel} onClick={() => conectarPagina(canal)}>
                    {lista.length ? 'Conectar outra conta' : canal === 'messenger' ? 'Entrar com Facebook' : `Conectar ${info.nome}`}
                  </Button>
                )}
              </div>
            </div>
          )
        })}
        <p className="cfg-apoio">Você pode desconectar quando quiser, aqui ou pelo painel da Meta.</p>
      </Painel>

      {paginas && (
        <EscolherPagina
          paginas={paginas.lista}
          foco={paginas.foco}
          onFechar={() => setPaginas(null)}
          onConfirmar={async (pageId, canais) => {
            if (demo) { setPaginas(null); notificar('Demonstração: nada foi conectado', 'info'); return }
            const r = await fetch('/api/canais/meta/conectar', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ token_usuario: paginas.token, page_id: pageId, canais, medico_id: medicoId }),
            })
            const j = await r.json()
            if (!r.ok) { notificar(j.error || 'Não foi possível conectar', 'erro'); if (j.conectados?.length) carregar(); return }
            setPaginas(null)
            notificar(j.conectados.length === 2 ? `Messenger e Instagram (@${j.instagram}) conectados` : j.conectados[0] === 'instagram' ? `Instagram @${j.instagram} conectado` : `Página ${j.pagina} conectada ao Messenger`)
            carregar()
          }}
        />
      )}

      {guiaWhatsApp && (
        <GuiaWhatsApp onFechar={() => setGuiaWhatsApp(false)} onContinuar={() => { setGuiaWhatsApp(false); conectarWhatsApp('coexistencia') }} />
      )}
    </>
  )
}

/** Antes de abrir a janela da Meta: o que vai acontecer, em 4 passos (diminui desistência e erro). */
function GuiaWhatsApp({ onFechar, onContinuar }: { onFechar: () => void; onContinuar: () => void }) {
  const passos = [
    { t: 'Atualize o WhatsApp Business no celular', d: 'Precisa da versão 2.24.17 ou mais nova (Play Store ou App Store).' },
    { t: 'Entre com o Facebook da clínica', d: 'Na janela da Meta, use a conta que administra o negócio.' },
    { t: 'Escolha conectar o app WhatsApp Business', d: 'Informe o número que está no celular. A Meta manda uma mensagem no app WhatsApp Business.' },
    { t: 'Confirme no celular', d: 'Abra a mensagem da Meta no WhatsApp Business, toque em “Conectar” e aceite compartilhar o histórico. Assim as conversas dos últimos 6 meses aparecem em Mensagens.' },
  ]
  return (
    <Modal titulo="Conectar o WhatsApp do celular" onClose={onFechar} largura={520} rodape={
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Button variant="secondary" onClick={onFechar}>Agora não</Button>
        <Button onClick={onContinuar}>Continuar na Meta</Button>
      </div>
    }>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <p style={{ margin: 0, fontSize: 13.5, color: T.text.secondary, lineHeight: 1.55 }}>
          O número continua no celular: a equipe pode responder pelo app ou pelo Clinical 360, e tudo fica sincronizado.
        </p>
        <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {passos.map((p, i) => (
            <li key={i} style={{ display: 'flex', gap: 12 }}>
              <span style={{ width: 18, flexShrink: 0, fontSize: 13.5, fontWeight: 500, color: 'var(--texto-3)', fontVariantNumeric: 'tabular-nums' }}>{i + 1}.</span>
              <span>
                <span style={{ display: 'block', fontSize: 13.5, fontWeight: 500, color: T.text.primary }}>{p.t}</span>
                <span style={{ display: 'block', fontSize: 12.5, color: T.text.secondary, lineHeight: 1.5, marginTop: 2 }}>{p.d}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="cfg-apoio">
          Se a janela só pedir um número novo, sem a opção de conectar o app, a Meta ainda não liberou essa opção para a sua conta. Feche e tente mais tarde, ou use um número novo só para o sistema.
        </p>
      </div>
    </Modal>
  )
}

function EscolherPagina({ paginas, foco, onFechar, onConfirmar }: {
  paginas: Pagina[]; foco: Canal
  onFechar: () => void
  onConfirmar: (pageId: string, canais: Canal[]) => Promise<void>
}) {
  const inicial = (foco === 'instagram' ? paginas.find(p => p.instagram) : undefined) || paginas[0]
  const [sel, setSel] = useState(inicial?.id || '')
  const pagina = paginas.find(p => p.id === sel)
  const [msg, setMsg] = useState(foco === 'messenger' || !inicial?.instagram)
  const [ig, setIg] = useState(!!inicial?.instagram)
  const [enviando, setEnviando] = useState(false)
  useEffect(() => { if (!pagina?.instagram) setIg(false) }, [pagina])

  const canais: Canal[] = [...(msg ? ['messenger' as Canal] : []), ...(ig && pagina?.instagram ? ['instagram' as Canal] : [])]
  return (
    <Modal titulo="Escolha a página da clínica" onClose={onFechar} largura={520} rodape={
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Button variant="secondary" onClick={onFechar}>Cancelar</Button>
        <Button disabled={!sel || !canais.length || enviando} onClick={async () => { setEnviando(true); await onConfirmar(sel, canais); setEnviando(false) }}>
          {enviando ? 'Conectando' : 'Conectar'}
        </Button>
      </div>
    }>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 320, overflowY: 'auto' }}>
        {paginas.map(p => {
          const ativa = p.id === sel
          return (
            <button key={p.id} type="button" aria-pressed={ativa} onClick={() => setSel(p.id)} style={{
              display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 10, cursor: 'pointer', textAlign: 'left',
              border: `1px solid ${ativa ? T.brand.primary : T.border.default}`, background: ativa ? 'var(--azul-suave)' : T.bg.card, font: 'inherit',
            }}>
              {p.foto ? <img src={p.foto} alt="" width={36} height={36} style={{ borderRadius: 10, objectFit: 'cover' }} /> : <CanalIcone canal="messenger" size={36} />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 500, color: T.text.primary }}>{p.nome}</div>
                <div style={{ fontSize: 12, color: p.instagram ? T.text.secondary : T.text.tertiary }}>
                  {p.instagram ? `Instagram @${p.instagram.username}` : 'Sem Instagram vinculado'}
                </div>
              </div>
              <span aria-hidden style={{ width: 18, height: 18, borderRadius: 99, border: `2px solid ${ativa ? T.brand.primary : T.border.strong}`, display: 'grid', placeItems: 'center' }}>
                {ativa && <span style={{ width: 8, height: 8, borderRadius: 99, background: T.brand.primary }} />}
              </span>
            </button>
          )
        })}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16, paddingTop: 14, borderTop: `1px solid ${T.border.muted}` }}>
        <span style={{ fontSize: 13, fontWeight: 500 }}>Receber mensagens de</span>
        <Checkbox checked={msg} onChange={setMsg} label="Messenger da página" />
        {pagina?.instagram
          ? <Checkbox checked={ig} onChange={setIg} label={`Instagram @${pagina.instagram.username}`} />
          : <span style={{ fontSize: 12.5, lineHeight: 1.5, color: T.text.tertiary }}>Esta página não tem Instagram profissional vinculado. Vincule no app do Instagram (Configurações, Conta, Compartilhamento com o Facebook) e conecte de novo.</span>}
      </div>
    </Modal>
  )
}
