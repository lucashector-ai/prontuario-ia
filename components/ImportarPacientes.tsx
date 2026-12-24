'use client'

import { useState, useRef, useEffect } from 'react'
import * as XLSX from 'xlsx'
import { parsearCSV } from '@/lib/csv'
import { supabase } from '@/lib/supabase'
import { Download, Upload } from '@/components/icones'
import { Badge, Button, Field, Input, Modal, Select, Switch, type BadgeTone } from '@/components/ui'
import { comTratamento } from '@/components/pacientes/formatos'
import { FILTRO_APOIO } from '@/lib/cargos'
import { ehDemo } from '@/lib/demo'
import { PACIENTES_DEMO } from '@/lib/demo-dados'

type Etapa = 'origem' | 'preview' | 'importando' | 'resultado'

type LinhaPreview = {
  linha: number
  dados: {
    nome: string
    cpf: string | null
    data_nascimento: string | null
    telefone: string | null
    sexo: string | null
    email: string | null
  }
  status: 'valido' | 'duplicado' | 'invalido'
  motivo?: string
}

type PreviewResult = {
  total: number
  validos: number
  duplicados: number
  invalidos: number
  linhas: LinhaPreview[]
}

type ResultadoImport = {
  atualizados: number
  inseridos: number
  pulados: number
  invalidos: number
}

export function ImportarPacientes({ aberto, onFechar, onImportado, medicoId, clinicaId }: {
  aberto: boolean
  onFechar: () => void
  onImportado: () => void
  medicoId?: string
  clinicaId?: string
}) {
  const [medicos, setMedicos] = useState<any[]>([])
  const [medicoDestino, setMedicoDestino] = useState<string>('')
  const [etapa, setEtapa] = useState<Etapa>('origem')
  const [linhasBrutas, setLinhasBrutas] = useState<any[]>([])
  const [preview, setPreview] = useState<PreviewResult | null>(null)
  const [resultado, setResultado] = useState<ResultadoImport | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [urlSheets, setUrlSheets] = useState('')
  const [nomeArquivo, setNomeArquivo] = useState('')
  // Duplicados: completar os dados vazios de quem já existe (nunca apaga nada)
  const [completarExistentes, setCompletarExistentes] = useState(true)
  const inputFileRef = useRef<HTMLInputElement>(null)
  const [sobre, setSobre] = useState(false)
  const demo = ehDemo()

  useEffect(() => {
    if (!aberto || !clinicaId || ehDemo()) return
    supabase
      .from('medicos')
      .select('id, nome, cargo, ativo')
      .eq('clinica_id', clinicaId)
      .eq('ativo', true)
      .not('cargo', 'in', FILTRO_APOIO)
      .order('nome')
      .then(({ data }) => {
        const lista = data || []
        setMedicos(lista)
        // Se tem exatamente 1 medico, seleciona automaticamente
        if (lista.length === 1) setMedicoDestino(lista[0].id)
      })
  }, [aberto, clinicaId])

  const resetar = () => {
    setEtapa('origem')
    setLinhasBrutas([])
    setPreview(null)
    setResultado(null)
    setErro(null)
    setUrlSheets('')
    setNomeArquivo('')
  }

  const fechar = () => {
    resetar()
    onFechar()
  }

  const processarArquivo = async (file: File) => {
    setCarregando(true)
    setErro(null)
    setNomeArquivo(file.name)
    try {
      const ext = file.name.toLowerCase()
      let linhas: any[] = []

      if (ext.endsWith('.csv')) {
        const texto = await file.text()
        linhas = parsearCSV(texto)
      } else if (ext.endsWith('.xlsx') || ext.endsWith('.xls')) {
        const buffer = await file.arrayBuffer()
        const workbook = XLSX.read(buffer, { type: 'array' })
        const primeiraPlanilha = workbook.SheetNames[0]
        const sheet = workbook.Sheets[primeiraPlanilha]
        linhas = XLSX.utils.sheet_to_json(sheet, { defval: '' })
      } else {
        throw new Error('Este tipo de arquivo não abre aqui. Use CSV ou Excel (.xlsx).')
      }

      if (linhas.length === 0) throw new Error('A planilha está vazia. Confira o arquivo e tente de novo.')
      if (linhas.length > 2000) throw new Error('Cada importação aceita até 2.000 pacientes. Divida a planilha em partes.')

      setLinhasBrutas(linhas)
      await fazerPreview(linhas)
    } catch (e: any) {
      setErro(e.message || 'Não foi possível ler a planilha. Confira o arquivo e tente de novo.')
    } finally {
      setCarregando(false)
    }
  }

  const processarGoogleSheets = async () => {
    if (!urlSheets.trim()) {
      setErro('Cole o link da planilha.')
      return
    }
    setCarregando(true)
    setErro(null)
    try {
      // Extrai ID do link
      const match = urlSheets.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)
      if (!match) throw new Error('Este link não é de uma planilha do Google. Copie o link em Compartilhar e cole aqui.')
      const id = match[1]
      const csvUrl = 'https://docs.google.com/spreadsheets/d/' + id + '/export?format=csv'

      const res = await fetch(csvUrl)
      if (!res.ok) throw new Error('A planilha não abriu. Em Compartilhar, libere para qualquer pessoa com o link e tente de novo.')
      const texto = await res.text()
      const linhas = parsearCSV(texto)

      if (linhas.length === 0) throw new Error('A planilha está vazia. Confira o link e tente de novo.')
      if (linhas.length > 2000) throw new Error('Cada importação aceita até 2.000 pacientes. Divida a planilha em partes.')

      setNomeArquivo('Google Planilhas')
      setLinhasBrutas(linhas)
      await fazerPreview(linhas)
    } catch (e: any) {
      setErro(e.message || 'Não foi possível abrir a planilha. Confira se o link está público.')
    } finally {
      setCarregando(false)
    }
  }

  const fazerPreview = async (linhas: any[]) => {
    if (ehDemo()) { setPreview(previaLocal(linhas)); setEtapa('preview'); return }
    const res = await fetch('/api/pacientes/importar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ medico_id: medicoDestino || medicoId, clinica_id: clinicaId, linhas, modo: 'preview' }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Não foi possível ler a planilha. Confira o arquivo e tente de novo.')
    setPreview(data)
    setEtapa('preview')
  }

  const baixarModelo = () => {
    const csv = '\uFEFF' + [
      'nome;cpf;data_nascimento;telefone;sexo;email;convenio;carteirinha;alergias;doencas;medicamentos;endereco;cidade',
      'João Silva;123.456.789-09;15/03/1985;(11) 99999-9999;Masculino;joao@email.com;Unimed;0012345678;Dipirona;"Hipertensão, Diabetes tipo 2";Losartana 50 mg;Rua das Flores, 100;São Paulo',
      'Maria Santos;987.654.321-00;22/07/1990;(11) 88888-8888;Feminino;maria@email.com;Particular;;;;;;Campinas',
    ].join('\n') + '\n'
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'modelo-pacientes.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  const confirmarImport = async () => {
    if (!preview || (preview.validos === 0 && !(completarExistentes && preview.duplicados > 0))) return
    if (ehDemo()) {
      setResultado({ inseridos: preview.validos, atualizados: completarExistentes ? preview.duplicados : 0, pulados: completarExistentes ? 0 : preview.duplicados, invalidos: preview.invalidos })
      setEtapa('resultado'); return
    }
    setEtapa('importando')
    setErro(null)
    try {
      const res = await fetch('/api/pacientes/importar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ medico_id: medicoDestino || medicoId, clinica_id: clinicaId, linhas: linhasBrutas, modo: 'import', atualizar_existentes: completarExistentes }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'A importação não terminou. Confira a conexão e tente de novo.')
      setResultado({
        atualizados: data.atualizados || 0,
        inseridos: data.inseridos || 0,
        pulados: data.pulados || 0,
        invalidos: data.invalidos || 0,
      })
      setEtapa('resultado')
    } catch (e: any) {
      setErro(e.message || 'A importação não terminou. Confira a conexão e tente de novo.')
      setEtapa('preview')
    }
  }

  const concluir = () => {
    onImportado()
    fechar()
  }

  if (!aberto) return null

  const podeImportar = !!preview && (preview.validos > 0 || (completarExistentes && preview.duplicados > 0))
  const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

  return (
    <Modal titulo={TITULOS[etapa]} largura={etapa === 'preview' ? 780 : 520} onClose={() => { if (etapa !== 'importando') (etapa === 'resultado' ? concluir : fechar)() }}
      rodape={etapa === 'preview' && preview ? <>
        <Button variant="secondary" onClick={resetar} style={{ marginRight: 'auto' }}>Trocar arquivo</Button>
        <Button onClick={confirmarImport} disabled={!podeImportar}>{preview.validos ? `Importar ${pl(preview.validos, 'paciente', 'pacientes')}` : 'Completar cadastros'}</Button>
      </> : etapa === 'resultado' ? <Button onClick={concluir}>Ver pacientes</Button> : undefined}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {erro && <p className="imp-erro" role="alert">{erro}</p>}

      {etapa === 'origem' && (
        <div style={{ display: 'grid', gap: 16 }}>
          {medicos.length > 1 && (
            <Field label="Médico que acompanha" hint="Sem escolha, cada paciente é ligado ao médico na primeira consulta.">
              <Select value={medicoDestino} onChange={e => setMedicoDestino(e.target.value)} aria-label="Médico que acompanha">
                <option value="">Definir no primeiro atendimento</option>
                {medicos.map(m => <option key={m.id} value={m.id}>{comTratamento(m.nome)}</option>)}
              </Select>
            </Field>
          )}
          {medicos.length === 1 && <p className="imp-apoio">Os pacientes ficam ligados a {comTratamento(medicos[0].nome)}.</p>}

          <button type="button" className="imp-arquivo" disabled={carregando} data-sobre={sobre || undefined} onClick={() => inputFileRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setSobre(true) }} onDragLeave={() => setSobre(false)}
            onDrop={e => { e.preventDefault(); setSobre(false); const f = e.dataTransfer.files?.[0]; if (f) processarArquivo(f) }}>
            <Upload size={22} color="var(--icone)" aria-hidden />
            <span><b>{carregando ? `Lendo ${nomeArquivo || 'a planilha'}…` : 'Escolher arquivo CSV ou Excel'}</b><span>Ou arraste até aqui. Até 2.000 pacientes por vez.</span></span>
          </button>
          <input ref={inputFileRef} type="file" accept=".csv,.xlsx,.xls" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) processarArquivo(f) }} />

          <Field label="Ou cole o link do Google Planilhas" hint="A planilha precisa estar aberta para qualquer pessoa com o link.">
            <div style={{ display: 'flex', gap: 8 }}>
              <Input value={urlSheets} onChange={e => setUrlSheets(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && urlSheets.trim()) processarGoogleSheets() }} placeholder="https://docs.google.com/spreadsheets/d/…" aria-label="Link do Google Planilhas" style={{ flex: 1, minWidth: 0 }} />
              <Button variant="secondary" onClick={processarGoogleSheets} disabled={carregando || !urlSheets.trim()}>{carregando ? 'Lendo…' : 'Ler'}</Button>
            </div>
          </Field>

          <div className="imp-modelo">
            <p className="imp-apoio" style={{ flex: '1 1 240px' }}>Só o nome é obrigatório. O modelo já vem com as colunas de contato, convênio, alergias, doenças e medicamentos.</p>
            <Button variant="secondary" icon={Download} onClick={baixarModelo}>Baixar modelo</Button>
          </div>
        </div>
      )}

      {etapa === 'preview' && preview && (
        <div style={{ display: 'grid', gap: 16 }}>
          <p className="imp-apoio">{nomeArquivo}: {pl(preview.total, 'linha lida', 'linhas lidas')}.</p>
          <div className="imp-numeros">
            <div><b>{preview.validos}</b><span>{preview.validos === 1 ? 'novo' : 'novos'}</span></div>
            <div><b>{preview.duplicados}</b><span>já {preview.duplicados === 1 ? 'cadastrado' : 'cadastrados'}</span></div>
            <div><b>{preview.invalidos}</b><span>com erro, fica{preview.invalidos === 1 ? '' : 'm'} de fora</span></div>
          </div>
          <div style={{ maxHeight: 320, overflow: 'auto' }} tabIndex={0} aria-label="Linhas da planilha">
            <table className="imp-tabela">
              <thead><tr><th>Linha</th><th>Nome</th><th className="largo">CPF</th><th className="largo">Telefone</th><th>Situação</th></tr></thead>
              <tbody>{preview.linhas.slice(0, 100).map((l, i) => {
                const [texto, tom] = SITUACAO[l.status]
                return (
                  <tr key={i}>
                    <td>{l.linha}</td><td style={{ color: 'var(--texto)', fontWeight: 500 }}>{l.dados.nome || 'Sem nome'}</td>
                    <td className="largo">{l.dados.cpf}</td><td className="largo">{l.dados.telefone}</td>
                    <td><Badge tone={tom} dot>{texto}</Badge>{l.motivo && l.status !== 'valido' && <span className="motivo">{l.motivo}</span>}</td>
                  </tr>
                )
              })}</tbody>
            </table>
          </div>
          {preview.linhas.length > 100 && <p className="imp-apoio">Aqui aparecem as primeiras 100 linhas. Todas as {preview.linhas.length} entram na importação.</p>}
          {preview.duplicados > 0 && <Switch checked={completarExistentes} onChange={setCompletarExistentes} label="Completar os dados de quem já existe" descricao="Preenche só o que está vazio no cadastro, como telefone, convênio e alergias. Nada é apagado ou trocado." />}
        </div>
      )}

      {etapa === 'importando' && (
        <div role="status" style={{ padding: '28px 0 32px', display: 'grid', gap: 14, justifyItems: 'center', textAlign: 'center' }}>
          <span className="imp-giro" aria-hidden />
          <p className="imp-apoio">Isso leva alguns segundos. Deixe esta janela aberta.</p>
        </div>
      )}

      {etapa === 'resultado' && resultado && (
        <div role="status" style={{ display: 'grid', gap: 14 }}>
          {demo && <p className="imp-apoio">Demonstração: nada foi gravado. Na sua conta, o resultado seria este.</p>}
          <div className="imp-numeros">
            <div><b>{resultado.inseridos}</b><span>{resultado.inseridos === 1 ? 'adicionado' : 'adicionados'}</span></div>
            {resultado.atualizados > 0 && <div><b>{resultado.atualizados}</b><span>{resultado.atualizados === 1 ? 'completado' : 'completados'}</span></div>}
            {resultado.pulados > 0 && <div><b>{resultado.pulados}</b><span>já {resultado.pulados === 1 ? 'existia' : 'existiam'}</span></div>}
            {resultado.invalidos > 0 && <div><b>{resultado.invalidos}</b><span>com erro</span></div>}
          </div>
        </div>
      )}
    </Modal>
  )
}

const TITULOS: Record<Etapa, string> = { origem: 'Importar pacientes', preview: 'Confira antes de importar', importando: 'Importando pacientes', resultado: 'Importação concluída' }
const SITUACAO: Record<LinhaPreview['status'], [string, BadgeTone]> = { valido: ['Novo', 'success'], duplicado: ['Já cadastrado', 'neutral'], invalido: ['Com erro', 'danger'] }

/** Demonstração: confere a planilha no próprio navegador, sem mandar nada para o servidor. */
function previaLocal(linhas: any[]): PreviewResult {
  const chave = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const ler = (l: any, nomes: string[]) => { const k = Object.keys(l).find(x => nomes.includes(chave(x))); return k ? String(l[k] ?? '').trim() || null : null }
  const vistos = new Set(PACIENTES_DEMO.map(p => p.nome.toLowerCase()))
  const out = linhas.map((l, i): LinhaPreview => {
    const nome = ler(l, ['nome', 'nomecompleto', 'paciente']) || ''
    const repetido = vistos.has(nome.toLowerCase())
    if (nome) vistos.add(nome.toLowerCase())
    return {
      linha: i + 2, status: !nome ? 'invalido' : repetido ? 'duplicado' : 'valido', motivo: !nome ? 'Falta o nome' : undefined,
      dados: { nome, cpf: ler(l, ['cpf', 'documento']), data_nascimento: null, telefone: ler(l, ['telefone', 'celular', 'whatsapp', 'fone']), sexo: null, email: null },
    }
  })
  const n = (s: LinhaPreview['status']) => out.filter(l => l.status === s).length
  return { total: out.length, validos: n('valido'), duplicados: n('duplicado'), invalidos: n('invalido'), linhas: out }
}

const CSS = `
.imp-apoio { margin: 0; font-size: 13.5px; line-height: 1.5; color: var(--texto-2); }
.imp-erro { margin: 0 0 16px; font-size: 13.5px; line-height: 1.5; color: var(--erro); }
.imp-arquivo { display: flex; align-items: center; gap: 14px; width: 100%; box-sizing: border-box; padding: 18px; border: 1px dashed rgba(20,30,50,.22); border-radius: 14px; background: #fff; font: inherit; text-align: left; cursor: pointer; }
.imp-arquivo:hover, .imp-arquivo[data-sobre] { background: var(--azul-suave); border-color: var(--azul); }
.imp-arquivo > span { display: grid; gap: 2px; font-size: 13px; color: var(--texto-2); } .imp-arquivo b { font-size: 14px; font-weight: 500; color: var(--texto); }
.imp-modelo { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding-top: 16px; border-top: 1px solid var(--linha); }
.imp-numeros { display: flex; gap: 32px; flex-wrap: wrap; } .imp-numeros > div { display: grid; gap: 2px; font-size: 13px; color: var(--texto-2); }
.imp-numeros b { font-size: 23px; font-weight: 600; letter-spacing: -.02em; color: var(--texto); font-variant-numeric: tabular-nums; }
.imp-tabela { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 13.5px; font-variant-numeric: tabular-nums; }
.imp-tabela th { position: sticky; top: 0; height: 34px; padding: 0 10px; text-align: left; font-weight: 400; font-size: 13px; color: var(--texto-2); background: #F5F6F7; }
.imp-tabela th:first-child { border-radius: 10px 0 0 10px; } .imp-tabela th:last-child { border-radius: 0 10px 10px 0; }
.imp-tabela td { height: 42px; padding: 0 10px; border-bottom: 1px solid var(--linha); color: var(--texto-2); } .imp-tabela .motivo { display: block; font-size: 12.5px; color: var(--texto-3); }
.imp-giro { width: 26px; height: 26px; border-radius: 50%; border: 2.5px solid var(--azul-suave); border-top-color: var(--azul); animation: imp-giro .8s linear infinite; }
@keyframes imp-giro { to { transform: rotate(360deg); } }
@media (max-width: 760px) { .imp-tabela .largo { display: none; } }
@media (prefers-reduced-motion: reduce) { .imp-giro { animation-duration: 3s; } }
`
