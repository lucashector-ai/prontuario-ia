"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button, SegmentedControl } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { Bloco, Painel } from '@/components/configuracoes/base'
import { ConfiguracaoConfirmacoes } from '@/components/confirmacoes/ConfiguracaoConfirmacoes'
import { avisoDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'

type Tab = "confirmacao" | "followup" | "nps" | "relatorio" | "pdf"
const ABAS: { value: Tab; label: string }[] = [
  { value: "confirmacao", label: "Confirmações" },
  { value: "followup", label: "Acompanhamento" },
  { value: "nps", label: "Pesquisa" },
  { value: "relatorio", label: "Relatório semanal" },
  { value: "pdf", label: "Relatório mensal" },
]

const SEM_CONEXAO = "Sem conexão com a internet. Confira e tente de novo."

export function Automacoes() {
  const router = useRouter()
  const [medico, setMedico] = useState<any>(null)
  const [aba, setAba] = useState<Tab>("confirmacao")
  const [carregando, setCarregando] = useState("")
  const [resultado, setResultado] = useState<any>(null)

  useEffect(() => {
    if (ehDemo()) { setMedico(MEDICO_DEMO); return }
    const m = localStorage.getItem("clinica_admin") || localStorage.getItem("medico")
    if (!m) { router.push("/login"); return }
    setMedico(JSON.parse(m))
  }, [router])

  const chamarAPI = async (chave: string, endpoint: string, body: any) => {
    if (!medico) return
    if (ehDemo()) { avisoDemo("Demonstração: nenhuma mensagem foi enviada."); return }
    setCarregando(chave)
    setResultado(null)
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ medico_id: medico.id, ...body }),
      })
      const data = await res.json()
      if (data.error) { notificar(data.error, "erro"); return }
      setResultado({ ...data, chave })
      const total = data.enviados ?? data.total ?? null
      notificar(total === null ? "Pronto" : total === 1 ? "1 mensagem enviada" : `${total} mensagens enviadas`)
    } catch {
      notificar(SEM_CONEXAO, "erro")
    } finally {
      setCarregando("")
    }
  }

  /** Envio na hora para vários pacientes: pede confirmação antes. */
  const envio = (chave: string, titulo: string, descricao: string, quem: string, endpoint: string, body: any) => (
    <Bloco titulo={titulo} descricao={descricao} acao={
      <Button variant="secondary" disabled={!!carregando} aria-label={`Enviar agora: ${titulo}`} onClick={async () => {
        if (await confirmar({ titulo: "Enviar as mensagens agora?", mensagem: `Vai pelo WhatsApp para ${quem}.`, confirmar: "Enviar agora" })) chamarAPI(chave, endpoint, body)
      }}>{carregando === chave ? "Enviando" : "Enviar agora"}</Button>
    }>
      {resultado?.chave === chave && resultado.enviados !== undefined && (
        <p role="status" style={{ margin: 0, fontSize: 13.5 }}>
          {resultado.enviados} de {resultado.total ?? resultado.enviados} pacientes receberam a mensagem.
        </p>
      )}
    </Bloco>
  )

  const gerarPdf = async () => {
    if (!medico) return
    if (ehDemo()) { avisoDemo("Demonstração: o relatório em PDF usa os dados reais da clínica."); return }
    setCarregando("pdf")
    try {
      const res = await fetch("/api/pdf-relatorio-mensal", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ medico_id: medico.id }),
      })
      if (!res.ok) { notificar((await res.json()).error || "Não foi possível gerar o relatório. Tente de novo.", "erro"); return }
      const html = await res.text()
      const win = window.open("", "_blank")
      if (!win) { notificar("O navegador bloqueou a janela do relatório. Libere as janelas deste site e tente de novo.", "erro"); return }
      win.document.write(html); win.document.close(); setTimeout(() => win.print(), 800)
      notificar("Relatório gerado. Na janela de impressão, escolha salvar como PDF.")
    } catch { notificar(SEM_CONEXAO, "erro") }
    finally { setCarregando("") }
  }

  return (
    <Painel titulo="Mensagens automáticas" descricao="Confirmações, acompanhamento e pesquisas enviadas pelo WhatsApp da clínica.">
      <div style={{ overflowX: "auto", scrollbarWidth: "none" }}>
        <SegmentedControl value={aba} onChange={v => { setAba(v); setResultado(null) }} options={ABAS} />
      </div>

      {aba === "confirmacao" && (<>
        <ConfiguracaoConfirmacoes />
        {envio("confirmacao", "Pedir confirmação agora", "Envia na hora para quem tem consulta nas próximas 24 horas, sem esperar o envio automático.",
          "os pacientes com consulta nas próximas 24 horas", "/api/whatsapp-confirmacao", {})}
      </>)}

      {aba === "followup" && (<>
        {envio("inativos", "Pacientes sem contato há 7 dias", "A Sofia pergunta como a pessoa está se sentindo e oferece ajuda.",
          "os pacientes sem contato há mais de 7 dias", "/api/whatsapp-checkin", { dias_sem_contato: 7 })}
        {envio("pos", "3 dias depois da consulta", "Pergunta sobre a evolução do paciente. Se a resposta indicar piora, o médico recebe um alerta.",
          "os pacientes sem contato há 3 dias", "/api/whatsapp-checkin", { dias_sem_contato: 3 })}
      </>)}

      {aba === "nps" && envio("nps", "Pesquisa de satisfação", "Quem foi atendido hoje dá uma nota de 0 a 10 pelo WhatsApp.",
        "os pacientes atendidos hoje", "/api/whatsapp-nps", {})}

      {aba === "relatorio" && (
        <Bloco titulo="Resumo da semana" descricao="Consultas realizadas, alertas pendentes, próximos agendamentos e pacientes novos no WhatsApp."
          acao={<Button variant="secondary" disabled={!!carregando} onClick={() => chamarAPI("semana", "/api/whatsapp-relatorio", {})}>{carregando === "semana" ? "Gerando" : "Gerar resumo"}</Button>}>
          {resultado?.periodo && (
            <div role="status" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="cfg-lista">
                <div className="cfg-linha"><span className="corpo">Período</span><span style={{ color: "var(--texto)" }}>{resultado.periodo.inicio} a {resultado.periodo.fim}</span></div>
                {([["Consultas", resultado.consultas_semana ?? 0], ["Alertas pendentes", resultado.alertas_pendentes?.length ?? 0], ["Novos no WhatsApp", resultado.novos_pacientes_wpp ?? 0]] as const).map(([l, v]) => (
                  <div key={l} className="cfg-linha"><span className="corpo">{l}</span><span style={{ color: "var(--texto)", fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>{v}</span></div>
                ))}
              </div>
              {resultado.resumo_ia && <p style={{ fontSize: 13.5, margin: 0, lineHeight: 1.6 }}>{resultado.resumo_ia}</p>}
            </div>
          )}
        </Bloco>
      )}

      {aba === "pdf" && (
        <Bloco titulo="Relatório do mês em PDF" descricao="Consultas, crescimento, diagnósticos mais frequentes, próximos agendamentos e uma análise feita por IA."
          acao={<Button variant="secondary" disabled={!!carregando} onClick={gerarPdf}>{carregando === "pdf" ? "Gerando" : "Gerar relatório"}</Button>} />
      )}
    </Painel>
  )
}
