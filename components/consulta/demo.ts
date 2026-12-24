/** Consultas de exemplo da demonstração (histórico e revisão). Nada aqui é real. */
import { PACIENTES_DEMO, consultasDemo } from '@/lib/demo-dados'
import type { Assinatura } from './assinatura'

/** Mais recentes primeiro. As duas primeiras estão para assinar (mesma conta do Início), as antigas são de antes da regra. */
export function consultasDoDemo() {
  return PACIENTES_DEMO.flatMap(p => consultasDemo(p).map(c => ({
    ...c,
    pacientes: { id: p.id, nome: p.nome, convenio: p.convenio },
    receita: p.medicamentos_uso ? `Uso contínuo:\n${p.medicamentos_uso.split('; ').map(x => '• ' + x).join('\n')}` : null,
    transcricao: null as string | null, compartilhada: false,
  }))).sort((a, b) => b.criado_em.localeCompare(a.criado_em)).map((c, i) => ({
    ...c, assinatura: (i < 2 ? 'rascunho' : i < 5 ? 'assinado' : null) as Assinatura, assinado_em: i >= 2 && i < 5 ? c.criado_em : null,
  }))
}
