'use client'

/** Exames: envia o arquivo, a IA organiza a primeira leitura e o médico confere e guarda no prontuário. */
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileDown, FileText, Paperclip, ScanSearch, Sparkles, TriangleAlert, Upload, Users, X } from '@/components/icones'
import { faixaDoExame } from '@/components/exames/faixa'
import { EstiloGestao } from '@/components/pacientes/base'
import { usePageHeader } from '@/components/shell/header-context'
import { AcoesDoCabecalho, Badge, Button, Card, EmptyState, Field, Icon, IconButton, Modal, Select, Textarea, type BadgeTone } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { registrarAcesso } from '@/lib/auditoria'
import { avisoDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'
import { PACIENTES_DEMO } from '@/lib/demo-dados'
import { supabase } from '@/lib/supabase'

const LIMITE_MB = 10
const STATUS: Record<string, [string, BadgeTone]> = { critico: ['Crítico', 'danger'], alterado: ['Fora da faixa', 'warning'], normal: ['Na faixa', 'success'] }

// Modo demonstração: análise fictícia, neutra e plausível (nada vai para a IA)
const ANALISE_DEMO = {
  tipo: 'Hemograma completo',
  data_exame: null as string | null,
  resumo: 'Plaquetas pouco abaixo da referência. Os demais valores estão na faixa.',
  valores: [
    { nome: 'Hemoglobina', valor: '13,8 g/dL', referencia: '12,0 a 16,0 g/dL', status: 'normal', interpretacao: 'Dentro da referência.' },
    { nome: 'Hematócrito', valor: '41%', referencia: '36 a 46%', status: 'normal', interpretacao: 'Dentro da referência.' },
    { nome: 'VCM', valor: '88 fL', referencia: '80 a 100 fL', status: 'normal', interpretacao: 'Hemácias de tamanho normal.' },
    { nome: 'Leucócitos', valor: '6.800 /mm³', referencia: '4.000 a 11.000 /mm³', status: 'normal', interpretacao: 'Sem sinais de infecção.' },
    { nome: 'Plaquetas', valor: '138.000 /mm³', referencia: '150.000 a 450.000 /mm³', status: 'alterado', interpretacao: 'Pouco abaixo da referência.' },
  ],
  alertas: ['Plaquetas em 138.000 /mm³, abaixo do mínimo de 150.000.'] as string[],
  conclusao: 'Redução leve das plaquetas, sem outras alterações. Correlacionar com a avaliação clínica.',
  recomendacoes: ['Repetir o hemograma para confirmar.', 'Conferir medicamentos em uso.'],
}

export default function Exames() {
  const router = useRouter()
  const [medico, setMedico] = useState<any>(null)
  const [demo, setDemo] = useState(false)
  const [imagem, setImagem] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [contexto, setContexto] = useState('')
  const [analisando, setAnalisando] = useState(false)
  const [analise, setAnalise] = useState<any>(null)
  const [erro, setErro] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const [arrastando, setArrastando] = useState(false)
  useEffect(() => {
    const ca_ = localStorage.getItem('clinica_admin')
    if (ehDemo()) { setMedico(MEDICO_DEMO); setDemo(true); return }
    const m = ca_ || localStorage.getItem('medico')
    if (!m) { router.push('/login'); return }
    setMedico(JSON.parse(m))
  }, [router])

  const handleImagem = (file: File) => {
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') { setErro('Este tipo de arquivo não abre aqui. Envie JPG, PNG ou PDF.'); return }
    if (file.size > LIMITE_MB * 1024 * 1024) { setErro(`O arquivo passa de ${LIMITE_MB} MB. Envie uma versão menor.`); return }
    setImagem(file)
    setAnalise(null)
    setErro('')
    const reader = new FileReader()
    reader.onload = e => setPreview(e.target?.result as string)
    reader.readAsDataURL(file)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    setArrastando(false)
    if (file) handleImagem(file)
  }

  const handleAnalisar = async () => {
    if (!imagem) return
    setAnalisando(true); setErro('')
    if (demo) {
      await new Promise(r => setTimeout(r, 2500))
      setAnalise(ANALISE_DEMO); setAnalisando(false)
      return
    }
    try {
      const form = new FormData()
      form.append('file', imagem)
      if (contexto) form.append('contexto', contexto)
      const res = await fetch('/api/analisar-exame', { method: 'POST', body: form })
      const data = await res.json()
      if (data.analise) {
        setAnalise(data.analise)
        registrarAcesso({ acao: 'visualizou', recurso: 'exame', detalhes: { tipo: data.analise.tipo || data.analise.tipo_exame || null } })
      }
      else setErro(data.error || 'A leitura não terminou. Tente de novo em instantes.')
    } catch { setErro('A leitura não terminou. Confira a conexão e tente de novo.') }
    finally { setAnalisando(false) }
  }

  // Estados para Exportar / Adicionar ao prontuário
  const [modalPaciente, setModalPaciente] = useState(false)
  const [pacientesList, setPacientesList] = useState<any[]>([])
  const [salvandoConsulta, setSalvandoConsulta] = useState(false)

  const carregarPacientes = async () => {
    if (!medico) return
    if (demo) { setPacientesList(PACIENTES_DEMO.map(p => ({ id: p.id, nome: p.nome }))); return }
    const ca = localStorage.getItem('clinica_admin')
    let medicoIdParaBusca = medico.id
    if (ca) {
      // Admin: pega pacientes de todos os médicos da clínica
      const { data: meds } = await supabase.from('medicos').select('id').eq('clinica_id', medico.clinica_id).eq('cargo', 'medico')
      const ids = (meds || []).map((m: any) => m.id)
      const { data: pacs } = await supabase.from('pacientes').select('id, nome').in('medico_id', ids).order('nome')
      setPacientesList(pacs || [])
    } else {
      const { data: pacs } = await supabase.from('pacientes').select('id, nome').eq('medico_id', medicoIdParaBusca).order('nome')
      setPacientesList(pacs || [])
    }
  }

  const exportarPDF = async () => {
    if (!analise) return
    if (demo) { avisoDemo('Demonstração: o PDF não é gerado.'); return }
    registrarAcesso({ acao: 'exportou', recurso: 'exame', detalhes: { tipo: analise.tipo || analise.tipo_exame || null } })
    try {
    const res = await fetch('/api/pdf-exame', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ medico, analise, contexto }),
    })
    const html = await res.text()
    const win = window.open('', '_blank')
    if (win) {
      win.document.write(html)
      win.document.close()
    } else notificar('O navegador bloqueou a janela do PDF. Libere pop-ups e tente de novo.', 'erro')
    } catch { notificar('O PDF não foi gerado. Tente de novo.', 'erro') }
  }

  const abrirModalPaciente = () => {
    carregarPacientes()
    setModalPaciente(true)
  }

  const [pacienteSelecionadoId, setPacienteSelecionadoId] = useState('')

  const adicionarAoPaciente = async () => {
    if (!medico || !analise || salvandoConsulta) return
    if (!pacienteSelecionadoId) return
    const paciente = pacientesList.find((p: any) => p.id === pacienteSelecionadoId)
    if (!paciente) return

    if (demo) { setModalPaciente(false); setPacienteSelecionadoId(''); avisoDemo(); return }
    setSalvandoConsulta(true)
    try {
      // Monta texto formatado com todos os campos da análise pra entrar como "objetivo"
      const partes: string[] = []
      if (analise.tipo) partes.push('TIPO DE EXAME: ' + analise.tipo)
      if (analise.resumo) partes.push('RESUMO: ' + analise.resumo)
      if ((analise.valores || []).length > 0) {
        partes.push('\nVALORES ENCONTRADOS:')
        for (const v of analise.valores) {
          partes.push('• ' + v.nome + ': ' + v.valor + ' (ref: ' + v.referencia + ') — ' + (v.status || '') + (v.interpretacao ? '. ' + v.interpretacao : ''))
        }
      }
      const objetivo = partes.join('\n')
      const alertasTxt = (analise.alertas || []).join(' | ')
      const conclusaoTxt = analise.conclusao || ''
      const planoTxt = (analise.recomendacoes || []).join(' • ')

      // Resolve medico_id: se admin, pega medico_id do paciente
      let medicoIdFinal = medico.id
      const ca = localStorage.getItem('clinica_admin')
      if (ca) {
        const { data: pac } = await supabase.from('pacientes').select('medico_id').eq('id', pacienteSelecionadoId).single()
        if (pac?.medico_id) medicoIdFinal = pac.medico_id
      }

      // Body sem 'tipo' (coluna não existe). Mesmo padrão da Nova Consulta.
      const body = {
        medico_id: medicoIdFinal,
        paciente_id: pacienteSelecionadoId,
        transcricao: contexto || '',
        subjetivo: contexto || 'Análise de exame realizada via IA',
        objetivo,
        avaliacao: alertasTxt || conclusaoTxt.slice(0, 200),
        plano: planoTxt,
        cids: [],
        alertas: analise.alertas || [],
        hipoteses: [],
        receita: '',
      }
      const r = await fetch('/api/consultas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const d = await r.json()
      if (!d.id) throw new Error(d.error)
      notificar('Exame guardado no prontuário de ' + paciente.nome + '. Falta você assinar.')
      setModalPaciente(false); setPacienteSelecionadoId('')
    } catch (err: any) {
      notificar(err instanceof TypeError || !err.message ? 'O exame não foi guardado. Confira a conexão e tente de novo.' : err.message, 'erro')
    }
    setSalvandoConsulta(false)
  }

  const ehPdf = imagem?.type === 'application/pdf'
  const tamanho = !imagem ? '' : imagem.size >= 1048576 ? (imagem.size / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(imagem.size / 1024)) + ' KB'
  const valores: any[] = analise?.valores || []
  const fora = valores.filter(v => v.status && v.status !== 'normal').length
  usePageHeader('Exames', 'A IA faz a primeira leitura, você confere')
  const escolher = () => inputRef.current?.click()

  return (
    <div className="c360-pagina gc exames">
      <EstiloGestao /><style dangerouslySetInnerHTML={{ __html: CSS }} />
      <AcoesDoCabecalho><Button variant={imagem && !analise ? 'secondary' : 'primary'} icon={Upload} onClick={escolher}>{imagem ? 'Enviar outro exame' : 'Enviar exame'}</Button></AcoesDoCabecalho>
      <input ref={inputRef} type="file" accept="image/*,application/pdf" hidden onChange={e => { const f = e.target.files?.[0]; if (f) handleImagem(f); e.target.value = '' }} />

      <div className="gc-coluna">
        <Card>
          <h2 className="gc-h2" style={{ marginBottom: 12 }}>Arquivo</h2>
          {imagem ? (
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Icon icon={FileText} size={20} color="var(--icone)" />
                <div style={{ flex: 1, minWidth: 0, fontSize: 13.5 }}>
                  <div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={imagem.name}>{imagem.name}</div>
                  <div style={{ fontSize: 13, color: 'var(--texto-3)' }}>{ehPdf ? 'PDF' : 'Imagem'}, {tamanho}</div>
                </div>
                <IconButton icon={X} size={32} aria-label="Tirar este exame" title="Tirar este exame" disabled={analisando} onClick={() => { setImagem(null); setPreview(null); setAnalise(null); setErro('') }} />
              </div>
              {preview && !ehPdf && <img src={preview} alt="Exame enviado" style={{ width: '100%', maxHeight: 260, objectFit: 'contain', borderRadius: 10, border: '1px solid var(--linha)' }} />}
            </div>
          ) : (
            <button type="button" className="exames-soltar" data-sobre={arrastando || undefined} onClick={escolher} onDrop={handleDrop} onDragOver={e => { e.preventDefault(); setArrastando(true) }} onDragLeave={() => setArrastando(false)}>
              <Upload size={22} color="var(--icone)" aria-hidden /><b>Arraste o exame ou escolha um arquivo</b><span>JPG, PNG ou PDF, até {LIMITE_MB} MB</span>
            </button>
          )}
          {demo && !imagem && <button type="button" className="gc-link" style={{ marginTop: 10 }} onClick={() => handleImagem(new File(['Hemograma completo (exemplo)'], 'hemograma-exemplo.pdf', { type: 'application/pdf' }))}>Usar um exame de exemplo</button>}
        </Card>
        <Card>
          <Field label="Contexto clínico (opcional)" hint="Idade, doenças e motivo do exame ajudam a IA a comparar melhor.">
            <Textarea aria-label="Contexto clínico" value={contexto} onChange={e => setContexto(e.target.value)} placeholder="Ex.: 58 anos, diabetes e hipertensão, em acompanhamento do colesterol" style={{ minHeight: 92 }} />
          </Field>
          {erro && <p className="gc-erro" role="alert" style={{ marginTop: 12 }}>{erro}</p>}
          {!analise && <Button block variant={imagem ? 'primary' : 'secondary'} size="lg" icon={ScanSearch} style={{ marginTop: 14 }} onClick={handleAnalisar} disabled={!imagem || analisando}>{analisando ? 'Lendo o exame…' : 'Ler com a IA'}</Button>}
          {analise && <Button block variant="secondary" style={{ marginTop: 14 }} onClick={handleAnalisar} disabled={analisando}>{analisando ? 'Lendo de novo…' : 'Ler de novo'}</Button>}
        </Card>
      </div>

      <div className="gc-coluna" aria-live="polite" aria-busy={analisando}>
        {analisando ? (
          <Card><div style={{ display: 'grid', gap: 14 }}><h2 className="gc-h2">Lendo o exame</h2><p className="gc-apoio">Costuma levar até 30 segundos. O resultado abre aqui.</p>{[70, 92, 84, 60].map(w => <div key={w} className="c360-skel" style={{ height: 14, width: `${w}%`, borderRadius: 7 }} />)}</div></Card>
        ) : !analise ? (
          <Card><EmptyState icon={ScanSearch} titulo="Nenhum exame aberto" descricao="Envie o arquivo e peça a leitura. Você recebe um resumo e cada resultado ao lado da referência." /></Card>
        ) : <>
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600, letterSpacing: '-.02em' }}>{analise.tipo || analise.tipo_exame || 'Resultado do exame'}</h2>
                <p className="gc-apoio">{[analise.data_exame && `Feito em ${analise.data_exame}`, valores.length > 0 && (fora ? `${fora} de ${valores.length} fora da faixa` : 'Todos os valores na faixa')].filter(Boolean).join(', ')}</p>
              </div>
              <Button variant="secondary" icon={FileDown} onClick={exportarPDF}>Baixar PDF</Button>
              <Button variant="secondary" icon={Paperclip} onClick={abrirModalPaciente}>Guardar no prontuário</Button>
            </div>
          </Card>
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}><Icon icon={Sparkles} size={18} color="var(--azul)" /><h2 className="gc-h2">Leitura da IA</h2></div>
            {analise.resumo && <p className="exames-texto">{analise.resumo}</p>}
            {analise.alertas?.length > 0 && <ul className="exames-lista">{analise.alertas.map((a: string, i: number) => <li key={i} style={{ color: 'var(--erro)', fontWeight: 500 }}><Icon icon={TriangleAlert} size={17} style={{ marginTop: 2, flexShrink: 0 }} />{a}</li>)}</ul>}
            {analise.conclusao && <><h3>Conclusão</h3><p className="exames-texto">{analise.conclusao}</p></>}
            {analise.recomendacoes?.length > 0 && <><h3>Sugestões</h3><ul className="exames-lista pontos">{analise.recomendacoes.map((r: string, i: number) => <li key={i}>{r}</li>)}</ul></>}
            <p style={{ margin: '14px 0 0', fontSize: 13, color: 'var(--texto-3)' }}>É uma primeira leitura. Confira com o arquivo original antes de decidir.</p>
          </Card>
          {valores.length > 0 && (
            <Card padding={0}>
              <div className="gc-barra"><h2 className="gc-h2">Resultados</h2></div>
              <div className="gc-rolagem"><table className="gc-tabela">
                <thead><tr><th>Exame</th><th>Resultado</th><th className="so-largo">Referência</th><th className="so-grande" style={{ width: 200 }}>Posição na faixa</th><th>Situação</th></tr></thead>
                <tbody>{valores.map((v, i) => {
                  const [texto, tom] = STATUS[v.status] || STATUS.normal, f = faixaDoExame(v.valor, v.referencia, v.status)
                  return (
                    <tr key={i}>
                      <td className="forte" style={{ whiteSpace: 'normal', paddingTop: 8, paddingBottom: 8 }}>{v.nome}{v.interpretacao && <span className="sub">{v.interpretacao}</span>}<span className="sub gc-so-celular">Referência: {v.referencia}</span></td>
                      <td className="forte">{v.valor}</td><td className="so-largo">{v.referencia}</td>
                      <td className="so-grande">{f && <span className="exames-faixa" aria-hidden><i style={{ left: `${f.ini}%`, width: `${f.fim - f.ini}%` }} /><b data-fora={!f.dentro || undefined} style={{ left: `${f.ponto}%` }} /></span>}</td>
                      <td><Badge tone={tom} dot>{texto}</Badge></td>
                    </tr>
                  )
                })}</tbody>
              </table></div>
            </Card>
          )}
        </>}
      </div>

      {modalPaciente && (
        <Modal titulo="Guardar no prontuário" largura={440} onClose={() => setModalPaciente(false)} rodape={pacientesList.length > 0 ? <>
          <Button variant="secondary" onClick={() => setModalPaciente(false)}>Cancelar</Button>
          <Button onClick={adicionarAoPaciente} disabled={salvandoConsulta || !pacienteSelecionadoId}>{salvandoConsulta ? 'Guardando…' : 'Guardar'}</Button>
        </> : undefined}>
          {!pacientesList.length ? <EmptyState icon={Users} titulo="Nenhum paciente ainda" descricao="Cadastre ou importe em Pacientes e volte aqui." /> : (
            <Field label="De quem é este exame?" hint="A leitura entra no histórico como um registro novo.">
              <Select aria-label="Paciente" value={pacienteSelecionadoId} onChange={e => setPacienteSelecionadoId(e.target.value)}>
                <option value="">Escolher paciente</option>
                {pacientesList.map((p: any) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </Select>
            </Field>
          )}
        </Modal>
      )}
    </div>
  )
}

const CSS = `
.exames { display: grid; grid-template-columns: 320px minmax(0,1fr); gap: 16px; align-items: start; }
.exames h3 { margin: 16px 0 4px; font-size: 13px; font-weight: 400; color: var(--texto-2); }
.exames-texto { margin: 0; font-size: 14px; line-height: 1.6; white-space: pre-wrap; }
.exames-soltar { display: grid; justify-items: center; gap: 6px; width: 100%; box-sizing: border-box; padding: 26px 16px; border: 1px dashed rgba(20,30,50,.22); border-radius: 14px; background: #fff; font: inherit; font-size: 13px; line-height: 1.45; text-align: center; color: var(--texto-2); cursor: pointer; }
.exames-soltar b { font-size: 14px; font-weight: 500; color: var(--texto); } .exames-soltar:hover, .exames-soltar[data-sobre] { background: var(--azul-suave); border-color: var(--azul); }
.exames-lista { margin: 10px 0 0; padding: 0; list-style: none; display: grid; gap: 6px; font-size: 14px; line-height: 1.5; } .exames-lista li { display: flex; gap: 8px; }
.exames-lista.pontos { margin-top: 4px; padding-left: 18px; list-style: disc; } .exames-lista.pontos li { display: list-item; }
.exames-faixa { position: relative; display: block; width: 180px; height: 6px; border-radius: 99px; background: rgba(20,30,50,.07); }
.exames-faixa i { position: absolute; top: 0; bottom: 0; border-radius: 99px; background: #C9D6F7; } .exames-faixa b { position: absolute; top: -3px; width: 12px; height: 12px; margin-left: -6px; box-sizing: border-box; border-radius: 50%; border: 2px solid #fff; background: var(--azul); box-shadow: 0 0 0 1px var(--contorno); }
.exames-faixa b[data-fora] { background: var(--atencao-ponto); }
@media (max-width: 1000px) { .exames { grid-template-columns: minmax(0,1fr); } }
`
