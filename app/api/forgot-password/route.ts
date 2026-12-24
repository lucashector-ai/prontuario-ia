import { NextRequest, NextResponse } from 'next/server'
import { enviarEmail } from '@/lib/email'
import { assinarLinkSenha } from '@/lib/token'
import { contasDoEmail, marcaDasContas } from '@/lib/recuperar-senha'
import { log } from '@/lib/logger'

const URL_APP = (process.env.NEXT_PUBLIC_APP_URL || 'https://clinical360.vercel.app').replace(/\/$/, '')

// Freio simples por instância: o mesmo e-mail só recebe um link por minuto
const ultimos = new Map<string, number>()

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
  if (Date.now() - (ultimos.get(chave) || 0) < 60_000) return NextResponse.json({ ok: true })
  if (ultimos.size > 5000) ultimos.clear()
  ultimos.set(chave, Date.now())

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
