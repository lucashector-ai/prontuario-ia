'use client'
/** Telas azuis curtas da sala: abrindo, sem acesso e fim da consulta para o paciente. */
import { AcaoAzul, ColunaAzul, OpcaoAzul, TelaAzul, TituloAzul } from '@/components/azul'
import { FileText, RotateCw, Video } from '@/components/icones'
import { anexoSeguro, primeiroNome } from './regras'
import type { Anexo } from './tipos'

export const CarregandoSala = () => (
  <TelaAzul composicao="aovivo"><div role="status"><TituloAzul>Abrindo a sala</TituloAzul></div></TelaAzul>
)

export function ErroSala({ titulo, texto, onTentar }: { titulo: string; texto: string; onTentar?: () => void }) {
  return (
    <TelaAzul>
      <div role="alert" style={{ flex: '1.2 1 420px', minWidth: 0 }}><TituloAzul apoio={texto}>{titulo}</TituloAzul></div>
      {onTentar && <ColunaAzul><AcaoAzul tom="branca" larga icone={RotateCw} onClick={onTentar}>Tentar de novo</AcaoAzul></ColunaAzul>}
    </TelaAzul>
  )
}

export function baixarAnexo(a: Pick<Anexo, 'url' | 'nome'>) {
  if (!anexoSeguro(a.url)) return
  const link = document.createElement('a')
  link.href = a.url; link.download = a.nome || 'arquivo'
  document.body.appendChild(link); link.click(); document.body.removeChild(link)
}

/** Fim para o paciente. Os arquivos que o médico mandou pelo chat somem ao fechar, então ficam aqui para baixar. */
export function EncerradaPaciente({ nome, saiu, arquivos, onVoltar }: { nome?: string | null; saiu: boolean; arquivos: Anexo[]; onVoltar: () => void }) {
  const p = primeiroNome(nome)
  return (
    <TelaAzul rodape="Se ficou alguma dúvida, fale com a clínica.">
      <TituloAzul apoio={saiu
        ? 'Você saiu da chamada. Se foi sem querer, é só entrar de novo.'
        : arquivos.length ? 'A consulta terminou. Baixe os arquivos antes de fechar esta página.' : 'A consulta terminou. Você já pode fechar esta página.'}>
        {p ? `Obrigado, ${p}` : 'Obrigado pela consulta'}
      </TituloAzul>
      {(saiu || arquivos.length > 0) && (
        <ColunaAzul>
          {saiu && <OpcaoAzul principal icone={Video} titulo="Entrar de novo" onClick={onVoltar} />}
          {arquivos.map((a, i) => <OpcaoAzul key={i} principal={!saiu && i === 0} icone={FileText} titulo="Baixar arquivo" apoio={a.nome} onClick={() => baixarAnexo(a)} />)}
        </ColunaAzul>
      )}
    </TelaAzul>
  )
}
