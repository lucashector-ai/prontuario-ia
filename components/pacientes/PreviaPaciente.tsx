'use client'
/** Resumo do paciente em gaveta, com os dados que a lista já tem. */
import { Mic, Trash2, TriangleAlert } from '@/components/icones'
import { Avatar, Button, Drawer, Icon } from '@/components/ui'
import { normalizarConvenio } from '@/lib/convenios'
import { Pares } from './base'
import { calcularIdade, comTratamento, dataCurta, nascimentoBR } from './formatos'

export function PreviaPaciente({ p, podeAtender, onFechar, onAbrir, onConsulta, onExcluir }: { p: any; podeAtender: boolean; onFechar: () => void; onAbrir: () => void; onConsulta: () => void; onExcluir: () => void }) {
  const anos = calcularIdade(p.data_nascimento)
  return (
    <Drawer titulo="Resumo do paciente" onClose={onFechar} rodape={<>
      <Button variant="ghost" icon={Trash2} onClick={onExcluir} style={{ marginRight: 'auto', color: 'var(--erro)' }}>Excluir</Button>
      {podeAtender && <Button variant="secondary" icon={Mic} onClick={onConsulta}>Iniciar consulta</Button>}
      <Button onClick={onAbrir}>Abrir ficha</Button>
    </>}>
      <div style={{ display: 'grid', gap: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Avatar nome={p.nome || '?'} size={56} src={p.foto_url} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 20, fontWeight: 600, letterSpacing: '-.02em' }}>{p.nome}</div>
            <div style={{ fontSize: 13.5, color: 'var(--texto-2)', marginTop: 2 }}>{[anos !== null && `${anos} anos`, p.sexo, normalizarConvenio(p.convenio)].filter(Boolean).join(', ')}</div>
          </div>
        </div>
        <DadosDeSaude p={p} />
        <Pares itens={[
          ['Telefone', p.telefone], ['Email', p.email], ['CPF', p.cpf], ['Nascimento', nascimentoBR(p.data_nascimento)],
          ['Carteirinha', p.nr_carteirinha], ['Médico', p.medico?.nome && comTratamento(p.medico.nome)], ['Cadastro', dataCurta(p.criado_em)],
        ]} />
      </div>
    </Drawer>
  )
}

/** Alergias, problemas e medicamentos, sempre com texto. Alergia vem primeiro e em vermelho. */
export function DadosDeSaude({ p }: { p: any }) {
  return (
    <div style={{ display: 'grid', gap: 12, fontSize: 13.5, lineHeight: 1.5 }}>
      <div>
        <div style={{ color: 'var(--texto-2)', fontSize: 13 }}>Alergias</div>
        {p.alergias?.trim()
          ? <div style={{ display: 'flex', gap: 8, color: 'var(--erro)', fontWeight: 600, marginTop: 2 }}><Icon icon={TriangleAlert} size={17} style={{ marginTop: 2, flexShrink: 0 }} /><span style={{ whiteSpace: 'pre-wrap' }}>{p.alergias}</span></div>
          : <div style={{ marginTop: 2 }}>Nenhuma registrada</div>}
      </div>
      {p.comorbidades?.trim() && <div><div style={{ color: 'var(--texto-2)', fontSize: 13 }}>Problemas ativos</div><div style={{ marginTop: 2, whiteSpace: 'pre-wrap' }}>{p.comorbidades}</div></div>}
      <div><div style={{ color: 'var(--texto-2)', fontSize: 13 }}>Em uso</div><div style={{ marginTop: 2, whiteSpace: 'pre-wrap', fontWeight: p.medicamentos_uso?.trim() ? 500 : 400 }}>{p.medicamentos_uso?.trim() || 'Nada registrado'}</div></div>
    </div>
  )
}
