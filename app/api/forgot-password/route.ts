import { NextRequest, NextResponse } from 'next/server'
import { enviarEmail } from '@/lib/email'
import { assinarLinkSenha } from '@/lib/token'
import { contasDoEmail, marcaDasContas } from '@/lib/recuperar-senha'
import { log } from '@/lib/logger'

const URL_APP = (process.env.NEXT_PUBLIC_APP_URL || 'https://clinical360.vercel.app').replace(/\/$/, '')

// Freio simples por instância: um link por minuto para cada e-mail e 10 pedidos por minuto para cada endereço de rede
const JANELA = 60_000
const ultimos = new Map<string, number>()
const porIp = new Map<string, { desde: number; n: number }>()

/** Tira o que já venceu; se ainda passar do teto, tira só os mais antigos (o Map guarda a ordem de entrada). */
function enxugar(mapa: Map<string, any>, quando: (v: any) => number, teto = 5000) {
  if (mapa.size <= teto) return
  for (const [k, v] of Array.from(mapa)) if (Date.now() - quando(v) >= JANELA) mapa.delete(k)
  for (const k of Array.from(mapa.keys()).slice(0, Math.max(0, mapa.size - teto))) mapa.delete(k)
}

function ipDemais(req: NextRequest) {
  const ip = req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim()
  if (!ip) return false
  const atual = porIp.get(ip)
  if (!atual || Date.now() - atual.desde >= JANELA) { porIp.delete(ip); porIp.set(ip, { desde: Date.now(), n: 1 }); enxugar(porIp, v => v.desde); return false }
  return ++atual.n > 10
}

/** Envia o link de troca de senha. A resposta é a mesma exista ou não a conta. */
export async function POST(req: NextRequest) {
  const { email } = await req.json().catch(() => ({}))
  if (typeof email !== 'string' || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
    return NextResponse.json({ error: 'Confira o e-mail digitado.' }, { status: 400 })
  }
  // Sem o serviço de e-mail ligado ninguém receberia nada: avisa em vez de fingir que enviou
  if (!process.env.RESEND_API_KEY) {
    log.warn('[esqueci a senha] RESEND_API_KEY ausente')
    return NextResponse.json({ error: 'O envio de e-mails ainda não está ligado. Peça ao administrador da clínica uma senha provisória.' }, { status: 503 })
  }
  const chave = email.trim().toLowerCase()
  if (ipDemais(req)) return NextResponse.json({ error: 'Muitos pedidos em pouco tempo. Espere um minuto e tente de novo.' }, { status: 429 })
  if (Date.now() - (ultimos.get(chave) || 0) < JANELA) return NextResponse.json({ ok: true })
  ultimos.delete(chave)
  ultimos.set(chave, Date.now())
  enxugar(ultimos, v => v)

  try {
    const { contas } = await contasDoEmail(chave)
    if (contas.length) {
      const link = `${URL_APP}/reset-password?token=${await assinarLinkSenha(chave, await marcaDasContas(contas))}`
      await enviarEmail(contas[0].email, 'Crie uma nova senha no Clinical 360', `
        <div style="font-family:Inter,Arial,sans-serif;font-size:16px;line-height:1.5;color:#1D1D1F;max-width:480px">
          <p>Recebemos um pedido para trocar a sua senha.</p>
          <p><a href="${link}" style="display:inline-block;padding:14px 22px;border-radius:12px;background:#3F6BDA;color:#fff;text-decoration:none;font-weight:500">Criar nova senha</a></p>
          <p style="color:#5E5E63">O link vale por 1 hora e só pode ser usado uma vez. Se não foi você, ignore este e-mail: a senha continua a mesma.</p>
        </div>`)
    }
  } catch (e: any) { log.error('[esqueci a senha]', e?.message) }
  return NextResponse.json({ ok: true })
}
