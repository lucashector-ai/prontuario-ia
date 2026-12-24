'use client'
/** Copia para a área de transferência e avisa. Sem acesso à área (endereço sem https, permissão negada), avisa também. */
import { notificar } from '@/components/ui/dialogos'

export async function copiarTexto(texto: string, aviso = 'Copiado', falha = 'O navegador não deixou copiar. Selecione o texto e copie.'): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto)
    notificar(aviso)
    return true
  } catch {
    notificar(falha, 'erro')
    return false
  }
}
