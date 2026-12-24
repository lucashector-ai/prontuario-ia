'use client'
/**
 * Gera um documento no servidor e mostra em outra aba. A aba abre no próprio clique: depois de
 * esperar a resposta, o navegador trata como pop-up e bloqueia.
 */
import { notificar } from '@/components/ui/dialogos'

export async function abrirDocumentoHtml(rota: string, corpo: unknown, { imprimir = true, falha = 'Não foi possível gerar o documento. Tente de novo.' } = {}): Promise<boolean> {
  const win = window.open('', '_blank')
  if (!win) { notificar('O navegador bloqueou a nova janela. Libere pop-ups para este site e tente de novo.', 'erro'); return false }
  win.document.write('<!doctype html><meta charset="utf-8"><title>Gerando o documento</title><p style="font:16px system-ui,sans-serif;padding:32px;color:#5B6472">Gerando o documento…</p>')
  try {
    const res = await fetch(rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    if (!res.ok) {
      const j = await res.json().catch(() => null)
      win.close(); notificar(j?.error || falha, 'erro'); return false
    }
    const html = await res.text()
    if (win.closed) return false
    win.document.open(); win.document.write(html); win.document.close()
    if (imprimir) setTimeout(() => { if (!win.closed) win.print() }, 600)
    return true
  } catch {
    win.close(); notificar(falha, 'erro'); return false
  }
}
