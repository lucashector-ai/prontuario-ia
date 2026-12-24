'use client'
/**
 * Peças compartilhadas pela recepção e pelo consultório: selos de status e
 * prioridade, escolha de prioridade e o comprovante de senha (tela + impressão).
 */
import { Accessibility, Droplet, Printer } from '@/components/icones'
import { tokens as T } from '@/lib/design-tokens'
import { Badge, Button, Modal, ModalAcoes, type BadgeTone } from '@/components/ui'
import { PRIORIDADES, RISCOS, ROTULO_STATUS, type Atendimento, type Prioridade, type StatusAtendimento } from '@/lib/atendimento/comum'

const TOM_STATUS: Record<StatusAtendimento, BadgeTone> = {
  aguardando_triagem: 'pending', em_triagem: 'info', aguardando: 'pending', chamado: 'accent', em_atendimento: 'info', finalizado: 'success', ausente: 'danger', cancelado: 'neutral',
}

export function SeloStatus({ status }: { status: StatusAtendimento }) {
  return <Badge tone={TOM_STATUS[status]} dot>{ROTULO_STATUS[status]}</Badge>
}

export function SeloPrioridade({ prioridade }: { prioridade: Prioridade }) {
  if (prioridade === 'normal') return null
  const p = PRIORIDADES.find(x => x.valor === prioridade)!
  return <Badge tone="warning" icon={prioridade === 'doador' ? Droplet : Accessibility}>{p.curto}</Badge>
}

export function idade(nascimento?: string | null): number | null {
  if (!nascimento) return null
  const n = new Date(nascimento + 'T12:00:00'); const h = new Date()
  if (isNaN(n.getTime())) return null
  let i = h.getFullYear() - n.getFullYear()
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) i--
  return i
}

export const horaCurta = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : '--:--'

export function esperaTexto(min: number) {
  if (min < 1) return 'agora'
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`
}

/** Lista de prioridades em botões grandes (rápido para a recepção). */
export function EscolhaPrioridade({ valor, onChange, sugerida }: { valor: Prioridade; onChange: (p: Prioridade) => void; sugerida?: Prioridade }) {
  return (
    <div role="radiogroup" aria-label="Prioridade" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 6 }}>
      {PRIORIDADES.map(p => {
        const ativo = valor === p.valor
        return (
          <button key={p.valor} type="button" role="radio" aria-checked={ativo} onClick={() => onChange(p.valor)} style={{
            display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', minHeight: 42, padding: '9px 12px', borderRadius: 10, cursor: 'pointer',
            fontFamily: 'inherit', fontSize: 13.5, lineHeight: 1.4, color: T.text.primary, background: ativo ? T.brand.primarySubtle : '#fff',
            border: `1px solid ${ativo ? T.brand.primary : T.border.default}`,
          }}>
            <span aria-hidden style={{ width: 16, height: 16, borderRadius: '50%', flexShrink: 0, background: '#fff', border: `1.5px solid ${ativo ? T.brand.primary : T.border.strong}`, display: 'grid', placeItems: 'center' }}>
              {ativo && <span style={{ width: 8, height: 8, borderRadius: '50%', background: T.brand.primary }} />}
            </span>
            <span style={{ flex: 1 }}>{p.label}</span>
            {sugerida === p.valor && p.valor !== 'normal' && <span style={{ fontSize: 12.5, color: T.brand.primaryDark }}>pela idade</span>}
          </button>
        )
      })}
    </div>
  )
}

/** Depois da chegada: para onde o paciente vai e, se a clínica usa senha, a senha grande com o botão de imprimir. */
export function ModalSenha({ at, setor, tv, onClose }: { at: Atendimento; setor?: string | null; tv?: boolean; onClose: () => void }) {
  return (
    <Modal titulo="Chegada confirmada" onClose={onClose} largura={400}>
      {at.senha && <><div style={{ fontSize: 13.5, color: T.text.secondary }}>Senha</div>
      <div style={{ fontSize: 64, fontWeight: 500, letterSpacing: '-.05em', color: T.text.primary, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}>{at.senha}</div></>}
      <div style={{ fontSize: 17, fontWeight: 600, letterSpacing: '-.02em', marginTop: at.senha ? 12 : 0 }}>{at.paciente?.nome}</div>
      <div style={{ fontSize: 13.5, color: T.text.secondary, marginTop: 4, lineHeight: 1.5 }}>
        {[at.medico?.nome, at.horario_previsto ? `horário das ${horaCurta(at.horario_previsto)}` : null].filter(Boolean).join(', ')}
        {setor && <div>Aguardar em {setor}</div>}
      </div>
      {at.prioridade !== 'normal' && <div style={{ marginTop: 10 }}><SeloPrioridade prioridade={at.prioridade} /></div>}
      <ModalAcoes>
        {at.senha && <Button variant="secondary" icon={Printer} onClick={() => imprimirSenha(at, setor, tv)}>Imprimir senha</Button>}
        <Button autoFocus={!at.senha} onClick={onClose}>Pronto</Button>
      </ModalAcoes>
    </Modal>
  )
}

/** Imprime a senha em papel de 80 mm (impressora térmica) ou A4, sem sair da tela. */
export function imprimirSenha(at: Atendimento, setor?: string | null, tv = true) {
  const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
  const nomeClinica = (() => { try { return JSON.parse(localStorage.getItem('clinica') || '{}').nome || '' } catch { return '' } })()
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Senha ${esc(at.senha)}</title><style>
    @page { size: 80mm auto; margin: 4mm }
    body { font-family: system-ui, sans-serif; text-align: center; margin: 0; color: #000 }
    .c { font-size: 13px; font-weight: 700 } .s { font-size: 54px; font-weight: 800; margin: 6px 0 } .l { font-size: 12px; margin: 2px 0 }
    hr { border: 0; border-top: 1px dashed #000; margin: 8px 0 }
  </style></head><body>
    <div class="c">${esc(nomeClinica)}</div><hr>
    <div class="l">SENHA</div><div class="s">${esc(at.senha)}</div>
    ${at.prioridade !== 'normal' ? '<div class="l"><b>ATENDIMENTO PRIORITÁRIO</b></div>' : ''}
    <div class="l">${esc(at.medico?.nome || '')}</div>
    ${setor ? `<div class="l">Aguarde em: ${esc(setor)}</div>` : ''}
    <hr><div class="l">Chegada ${horaCurta(at.chegada_em)}, ${new Date().toLocaleDateString('pt-BR')}</div>
    <div class="l">${tv ? 'Fique atento à TV da sala de espera.' : 'Aguarde ser chamado.'}</div>
  </body></html>`
  const f = document.createElement('iframe')
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(f)
  const doc = f.contentWindow!.document
  doc.open(); doc.write(html); doc.close()
  setTimeout(() => { f.contentWindow!.focus(); f.contentWindow!.print(); setTimeout(() => f.remove(), 1000) }, 150)
}

export function SenhaChip({ senha, destaque }: { senha: string; destaque?: boolean }) {
  if (!senha) return null   // clínica que não usa senha
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: 46, height: 24, padding: '0 7px', boxSizing: 'border-box', borderRadius: 8, fontSize: 13, fontWeight: 500,
      fontVariantNumeric: 'tabular-nums', background: destaque ? T.brand.primary : 'rgba(20,30,50,0.042)', color: destaque ? '#fff' : T.text.primary, flexShrink: 0,
    }}>{senha}</span>
  )
}

/** Classificação de risco da triagem: a cor vem sempre com o nome escrito. */
export function SeloRisco({ risco, completo }: { risco?: string | null; completo?: boolean }) {
  const r = RISCOS.find(x => x.valor === risco)
  if (!r) return null
  return (
    <span title={`Cor ${r.valor}, atendimento ${r.prazo}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 500, lineHeight: 1.4, color: T.text.primary, whiteSpace: 'nowrap', flexShrink: 0 }}>
      <span aria-hidden style={{ width: 9, height: 9, borderRadius: 3, background: r.cor }} />{r.label}{completo ? `, ${r.prazo}` : ''}
    </span>
  )
}
