'use client'
/**
 * Minha clínica → Recepção e painel: salas de espera (cada uma com sua TV),
 * consultórios e o que o painel mostra (LGPD), fala e avisa no WhatsApp.
 */
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Copy, DoorOpen, ExternalLink, MonitorPlay, Plus, RefreshCw, Trash2 } from '@/components/icones'
import { tokens as T } from '@/lib/design-tokens'
import { Button, Card, EmptyState, Field, IconButton, Input, SegmentedControl, Switch } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { carregarConfig, ehDemo, excluirConfig, salvarConfig, ErroApi, type Config } from '@/lib/atendimento/cliente'
import type { Consultorio, ExibicaoPainel, Setor } from '@/lib/atendimento/comum'

const EXIBICOES: { value: ExibicaoPainel; label: string }[] = [
  { value: 'senha', label: 'Só a senha' },
  { value: 'senha_nome', label: 'Senha, nome e sobrenome' },
  { value: 'nome_completo', label: 'Nome completo' },
]

export default function ConfigAtendimento() {
  const router = useRouter()
  const [config, setConfig] = useState<Config | null>(null)
  const [erro, setErro] = useState<{ msg: string; migration: boolean } | null>(null)

  const recarregar = () => carregarConfig().then(c => { setConfig(c); setErro(null) })
    .catch(e => setErro({ msg: e.message, migration: e instanceof ErroApi && e.faltaMigration }))
  useEffect(() => { recarregar() }, [])

  const salvar = async (metodo: 'POST' | 'PATCH', corpo: any, ok?: string) => {
    try { await salvarConfig(metodo, corpo); if (ok) notificar(ok); await recarregar() }
    catch (e: any) { notificar(e.message, 'erro') }
  }

  if (erro?.migration) return <Card><EmptyState icon={MonitorPlay} titulo="O módulo de atendimento ainda não está ativo" descricao="Recepção, fila e painel da TV precisam ser liberados na sua conta. Fale com o suporte do Clinical 360 para liberar." /></Card>
  if (erro) return <Card><EmptyState icon={MonitorPlay} titulo="Não foi possível carregar" descricao={erro.msg} acao={<Button variant="secondary" onClick={recarregar}>Tentar de novo</Button>} /></Card>
  if (!config) return <Card><span className="c360-skel" style={{ display: 'block', height: 120, borderRadius: 10 }} /></Card>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 920 }}>
      <Card>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
          {[
            { t: 'Recepção', d: 'Confirma a chegada e gera a senha com a prioridade da lei.', href: '/atendimento/recepcao' },
            { t: 'Painel na TV', d: 'Mostra e fala quem foi chamado e para qual consultório.', href: null },
            { t: 'Consultório', d: 'O médico chama o próximo e finaliza com o retorno.', href: '/atendimento/consultorio' },
          ].map(p => (
            <div key={p.t}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{p.t}</div>
                <div style={{ fontSize: 13, color: T.text.secondary, marginTop: 2, lineHeight: 1.45 }}>{p.d}</div>
                {p.href && <button type="button" onClick={() => router.push(p.href! + (ehDemo() ? '?demo=1' : ''))} style={linkBtn}>Abrir {p.t.toLowerCase()}</button>}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {config.setores.length === 0 ? <ConfigInicial onCriar={recarregar} /> : config.setores.map(s => (
        <CartaoSetor key={s.id} setor={s} consultorios={config.consultorios.filter(c => c.setor_id === s.id)} salvar={salvar} recarregar={recarregar} />
      ))}

      {config.setores.length > 0 && (
        <Button variant="secondary" icon={Plus} style={{ alignSelf: 'flex-start' }}
          onClick={() => salvar('POST', { tipo: 'setor', nome: `Sala de espera ${config.setores.length + 1}` }, 'Sala de espera criada')}>
          Outra sala de espera (outro andar ou ala)
        </Button>
      )}
    </div>
  )
}

const linkBtn: React.CSSProperties = { border: 'none', background: 'none', padding: 0, marginTop: 6, cursor: 'pointer', color: 'var(--azul-texto)', fontWeight: 500, fontSize: 13, fontFamily: 'inherit' }

function ConfigInicial({ onCriar }: { onCriar: () => void }) {
  const [nome, setNome] = useState('Recepção')
  const [qtd, setQtd] = useState('3')
  const [criando, setCriando] = useState(false)
  const criar = async () => {
    setCriando(true)
    try {
      const { item: setor } = await salvarConfig('POST', { tipo: 'setor', nome: nome.trim() || 'Recepção' })
      const n = Math.min(30, Math.max(1, Number(qtd) || 1))
      for (let i = 1; i <= n; i++) await salvarConfig('POST', { tipo: 'consultorio', setor_id: setor.id, nome: `Consultório ${i}`, ordem: i })
      notificar('Sala criada. Abra o link do painel na TV da sala de espera.')
      onCriar()
    } catch (e: any) { notificar(e.message, 'erro'); setCriando(false) }
  }
  return (
    <Card titulo="Criar a primeira sala de espera">
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Field label="Nome da sala de espera" style={{ flex: '1 1 220px' }}><Input aria-label="Nome da sala de espera" value={nome} onChange={e => setNome(e.target.value)} /></Field>
        <Field label="Quantos consultórios?" style={{ width: 170 }}><Input aria-label="Quantos consultórios" value={qtd} onChange={e => setQtd(e.target.value.replace(/\D/g, '').slice(0, 2))} inputMode="numeric" /></Field>
        <Button icon={MonitorPlay} onClick={criar} disabled={criando}>{criando ? 'Criando' : 'Criar'}</Button>
      </div>
      <div style={{ fontSize: 12.5, color: T.text.tertiary, marginTop: 10 }}>Depois dá para renomear (por exemplo, Sala 204, Cardiologia), criar outras salas de espera e mudar o que a TV mostra.</div>
    </Card>
  )
}

function CartaoSetor({ setor, consultorios, salvar, recarregar }: {
  setor: Setor; consultorios: Consultorio[]
  salvar: (m: 'POST' | 'PATCH', corpo: any, ok?: string) => Promise<void>
  recarregar: () => void
}) {
  const [nome, setNome] = useState(setor.nome)
  const [mensagem, setMensagem] = useState(setor.painel_mensagem || '')
  const [novoConsultorio, setNovoConsultorio] = useState('')
  useEffect(() => { setNome(setor.nome); setMensagem(setor.painel_mensagem || '') }, [setor])

  const link = typeof window !== 'undefined' ? `${window.location.origin}/painel/${setor.painel_token}${ehDemo() ? '?demo=1' : ''}` : ''
  const linkTotem = typeof window !== 'undefined' && (setor.totem_token || ehDemo()) ? `${window.location.origin}/totem/${ehDemo() ? 'demo?demo=1' : setor.totem_token}` : ''
  const patch = (c: any, ok?: string) => salvar('PATCH', { tipo: 'setor', id: setor.id, ...c }, ok)

  const copiar = async () => { try { await navigator.clipboard.writeText(link); notificar('Link copiado. Abra na TV') } catch { notificar('Não deu para copiar. Selecione o link e copie.', 'erro') } }
  const novoLink = async () => {
    if (!(await confirmar({ titulo: 'Gerar um link novo?', mensagem: 'A TV com o link antigo para de funcionar. Use se o link vazou ou trocou de TV.', confirmar: 'Gerar novo link' }))) return
    await patch({ novo_link: true }, 'Link novo gerado. Atualize na TV')
  }
  const excluirSetor = async () => {
    if (!(await confirmar({ titulo: `Excluir ${setor.nome}?`, mensagem: 'Os consultórios desta sala também saem. O histórico de atendimentos continua.', confirmar: 'Excluir', perigo: true }))) return
    try { await excluirConfig('setor', setor.id); notificar('Sala de espera excluída'); recarregar() } catch (e: any) { notificar(e.message, 'erro') }
  }
  const addConsultorio = async () => {
    const n = novoConsultorio.trim() || `Consultório ${consultorios.length + 1}`
    await salvar('POST', { tipo: 'consultorio', setor_id: setor.id, nome: n, ordem: consultorios.length + 1 })
    setNovoConsultorio('')
  }

  return (
    <Card padding={0}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '16px 18px', borderBottom: `1px solid ${T.border.muted}` }}>
        <Input value={nome} onChange={e => setNome(e.target.value)} onBlur={() => nome.trim() && nome !== setor.nome && patch({ nome }, 'Nome salvo')}
          aria-label="Nome da sala de espera" style={{ fontWeight: 600, fontSize: 15, maxWidth: 360, flex: '1 1 200px' }} />
        <Switch checked={setor.ativo} onChange={v => patch({ ativo: v })} label={setor.ativo ? 'Ativa' : 'Desativada'} />
        <IconButton icon={Trash2} tone="danger" size={32} title="Excluir sala de espera" onClick={excluirSetor} />
      </div>

      <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Field label="Link do painel (abra na TV)" hint="Smart TV, Chromecast ou mini PC com navegador. Na primeira vez, toque em “Ativar som e tela cheia”.">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Input aria-label="Link do painel" value={link} readOnly onFocus={e => e.currentTarget.select()} className="mono" style={{ flex: '1 1 300px', fontSize: 12.5 }} />
            <Button variant="secondary" icon={Copy} onClick={copiar}>Copiar</Button>
            <Button variant="secondary" icon={ExternalLink} onClick={() => window.open(link, '_blank')}>Abrir</Button>
            <IconButton icon={RefreshCw} size={36} variant="outline" title="Gerar link novo" onClick={novoLink} />
          </div>
        </Field>

        <Field label="O que a TV mostra" hint="Padrão: primeiro e segundo nome, como Maria Silva. Nunca mostramos motivo ou especialidade (LGPD).">
          <SegmentedControl options={EXIBICOES} value={setor.painel_exibicao} onChange={v => patch({ painel_exibicao: v })} />
        </Field>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
          <Switch checked={setor.painel_voz} onChange={v => patch({ painel_voz: v })} label="Chamar por voz" descricao="A TV fala a senha, o nome e o consultório." />
          <Switch checked={setor.avisar_whatsapp} onChange={v => patch({ avisar_whatsapp: v })} label="Avisar no WhatsApp" descricao="“Você é o próximo” e “É a sua vez” para o paciente." />
          <Switch checked={!!setor.usa_triagem} onChange={v => patch({ usa_triagem: v }, v ? 'Triagem ligada: depois do check-in, o paciente vai para a triagem' : 'Triagem desligada')} label="Triagem antes do médico" descricao="Enfermagem registra sinais vitais e a cor de risco; a fila do médico ordena pela gravidade." />
        </div>

        <div style={{ padding: 12, borderRadius: 10, border: `1px solid ${T.border.default}`, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Switch checked={!!setor.totem_ativo} onChange={v => patch({ totem_ativo: v }, v ? 'Totem ligado. Abra o link no tablet da entrada' : 'Totem desligado')}
            label="Totem de autoatendimento" descricao="Tablet na entrada: o paciente confirma a chegada pelo CPF ou pega senha para o balcão." />
          {setor.totem_ativo && linkTotem && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Input value={linkTotem} readOnly onFocus={e => e.currentTarget.select()} className="mono" style={{ flex: '1 1 300px', fontSize: 12.5 }} aria-label="Link do totem" />
              <Button variant="secondary" icon={Copy} onClick={async () => { try { await navigator.clipboard.writeText(linkTotem); notificar('Link do totem copiado') } catch { notificar('Não deu para copiar. Selecione o link e copie.', 'erro') } }}>Copiar</Button>
              <Button variant="secondary" icon={ExternalLink} onClick={() => window.open(linkTotem, '_blank')}>Abrir</Button>
              <IconButton icon={RefreshCw} size={36} variant="outline" title="Gerar link novo do totem" onClick={async () => {
                if (await confirmar({ titulo: 'Gerar link novo do totem?', mensagem: 'O tablet com o link antigo para de funcionar.', confirmar: 'Gerar novo link' })) patch({ novo_link_totem: true }, 'Link novo do totem gerado')
              }} />
            </div>
          )}
          {setor.totem_ativo && <div style={{ fontSize: 12.5, color: T.text.tertiary }}>Com uma impressora térmica, o totem imprime a senha sozinho. Peça ao suporte para configurar.</div>}
        </div>

        <Field label="Mensagem no rodapé da TV (opcional)">
          <Input aria-label="Mensagem no rodapé da TV" value={mensagem} onChange={e => setMensagem(e.target.value)} onBlur={() => mensagem !== (setor.painel_mensagem || '') && patch({ painel_mensagem: mensagem }, 'Mensagem salva')}
            placeholder="Ex.: mantenha o celular por perto" maxLength={200} />
        </Field>

        <Field label={`Consultórios (${consultorios.length})`}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {consultorios.map(c => <LinhaConsultorio key={c.id} c={c} salvar={salvar} recarregar={recarregar} />)}
            <div style={{ display: 'flex', gap: 8 }}>
              <Input aria-label="Nome do novo consultório" value={novoConsultorio} onChange={e => setNovoConsultorio(e.target.value)} onKeyDown={e => e.key === 'Enter' && addConsultorio()}
                placeholder={`Consultório ${consultorios.length + 1}`} style={{ maxWidth: 300 }} />
              <Button variant="secondary" icon={Plus} onClick={addConsultorio}>Adicionar</Button>
            </div>
          </div>
        </Field>
      </div>
    </Card>
  )
}

function LinhaConsultorio({ c, salvar, recarregar }: { c: Consultorio; salvar: (m: 'POST' | 'PATCH', corpo: any, ok?: string) => Promise<void>; recarregar: () => void }) {
  const [nome, setNome] = useState(c.nome)
  useEffect(() => setNome(c.nome), [c.nome])
  const excluir = async () => {
    if (!(await confirmar({ titulo: `Excluir ${c.nome}?`, confirmar: 'Excluir', perigo: true }))) return
    try { await excluirConfig('consultorio', c.id); recarregar() } catch (e: any) { notificar(e.message, 'erro') }
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <DoorOpen size={16} color={T.text.tertiary} />
      <Input value={nome} onChange={e => setNome(e.target.value)} onBlur={() => nome.trim() && nome !== c.nome && salvar('PATCH', { tipo: 'consultorio', id: c.id, nome }, 'Consultório renomeado')}
        style={{ maxWidth: 300 }} aria-label="Nome do consultório" />
      <IconButton icon={Trash2} tone="danger" size={32} title="Excluir consultório" onClick={excluir} />
    </div>
  )
}
