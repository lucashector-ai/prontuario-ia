'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Check, ClipboardCheck, FileUp, Mail, MessageCircle, Play, Plus } from '@/components/icones'
import { destinoInicial } from '@/lib/destino'
import { Consulta } from './Consulta'
import { useMovimento } from './useMovimento'
import {
  ANTES, COMPARACAO, DEPOIS, DUVIDAS, EMAIL, EMAIL_PRIVACIDADE, INTEGRACOES, MENU, MODULOS, PERFIS, PLANOS, RECURSOS_POR_PLANO,
  RODAPE, SEGURANCA, TELEFONE, WHATSAPP, type Etapa,
} from './conteudo'
import s from './site.module.css'

const ordem = (i: number) => ({ '--i': i } as React.CSSProperties)
const externo = (href: string) => (href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})

/** Quem já entrou volta para o sistema, sem passar pelo cadastro de novo. */
function useDestino() {
  const [logado, setLogado] = useState<string | null>(null)
  useEffect(() => {
    try {
      const clinica = localStorage.getItem('clinica_admin'), conta = clinica || localStorage.getItem('medico')
      if (conta) setLogado(destinoInicial(clinica ? 'clinica' : 'medico', JSON.parse(conta)))
    } catch { /* sem sessão: mostra o site como visitante */ }
  }, [])
  return { logado, comecar: logado || '/cadastro', plano: logado ? '/planos' : '/cadastro' }
}

/** Menu do celular: no computador os mesmos links já ficam na barra. */
function MenuCelular({ comecar, textoComecar }: { comecar: string; textoComecar: string }) {
  const [aberto, setAberto] = useState(false)
  const botao = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!aberto) return
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); botao.current?.focus() } }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aberto])
  return (
    <div className={s.menuCelular}>
      <button ref={botao} type="button" aria-expanded={aberto} aria-controls="menu-celular" onClick={() => setAberto(a => !a)}>{aberto ? 'Fechar' : 'Menu'}</button>
      {aberto && (
        <nav id="menu-celular" aria-label="Menu">
          {MENU.map(([t, h]) => <a key={h} href={h} onClick={() => setAberto(false)}>{t}</a>)}
          <Link href={comecar} className={`${s.botao} ${s.branco}`}>{textoComecar}</Link>
        </nav>
      )}
    </div>
  )
}

function BlocoEtapa({ e, invertido }: { e: Etapa; invertido?: boolean }) {
  return (
    <div className={`${s.entra} ${s.etapa} ${invertido ? s.invertido : ''}`}>
      <div className={s.foto} style={{ aspectRatio: e.proporcao }}><img src={e.foto} alt={e.alt} loading="lazy" /></div>
      <div className={s.etapaTexto}>
        <p className={s.quando}>{e.quando}</p>
        <h3 className={s.h3}>{e.titulo}</h3>
        <p className={s.lead}>{e.texto}</p>
        <ul className={s.lista}>
          {e.itens.map((it, i) => <li key={it.titulo} className={s.item} style={ordem(i)}><it.icone size={23} />{it.titulo}</li>)}
        </ul>
      </div>
    </div>
  )
}

function Perfis() {
  const [atual, setAtual] = useState(0)
  const p = PERFIS[atual]
  return (
    <section id="perfis" className={`${s.secao} ${s.margem}`}>
      <div className={s.largura}>
        <h2 className={`${s.h2} ${s.curto}`}>Do consultório solo à rede de clínicas</h2>
        <div role="group" aria-label="Escolha o perfil" className={`${s.trilho} ${s.trilhoClaro}`}>
          {PERFIS.map((x, i) => <button key={x.nome} type="button" aria-pressed={i === atual} onClick={() => setAtual(i)}>{x.nome}</button>)}
        </div>
        <div className={`${s.cartao} ${s.perfil}`} aria-live="polite">
          <img src={p.foto} alt={p.alt} loading="lazy" />
          <div className={s.perfilTexto}>
            <h3 className={s.h3}>{p.titulo}</h3>
            <p className={s.lead}>{p.texto}</p>
            <ul className={s.lista}>{p.itens.map(t => <li key={t} className={s.item}><Check size={20} color="#3F6BDA" />{t}</li>)}</ul>
            <p className={s.indicado}>Plano indicado <a href="#planos">{p.plano}</a></p>
          </div>
        </div>
      </div>
    </section>
  )
}

function Planos({ destino }: { destino: (id: string) => string }) {
  const [visto, setVisto] = useState(() => Math.max(0, PLANOS.findIndex(p => p.destaque)))   // no celular a comparação mostra um plano por vez
  return (
    <section id="planos" className={`${s.secao} ${s.margem}`}>
      <div className={s.largura}>
        <div className={s.cabeca}>
          <h2 className={s.h2}>Comece sozinho, cresça com a equipe</h2>
          <p className={s.lead}>Preço por mês no plano anual. Sem fidelidade, cancele quando quiser.</p>
        </div>
        <div className={s.planos}>
          {PLANOS.map(p => (
            <div key={p.id} className={`${s.luzCartao} ${s.sobe} ${s.plano} ${p.destaque ? s.azul : s.cartao}`}>
              <div><h3>{p.nome}</h3><p>{p.para}</p></div>
              <div><strong className={s.preco}>R$ {p.preco}</strong><p>{p.abaixo}</p></div>
              <Link href={destino(p.id)} className={`${s.botao} ${s.branco} ${p.destaque ? '' : s.contorno}`}>{p.botao}</Link>
              <ul>{p.itens.map(t => <li key={t}><Check size={19} color={p.destaque ? '#fff' : '#3F6BDA'} />{t}</li>)}</ul>
            </div>
          ))}
        </div>
        <details className={s.comparar}>
          <summary className={`${s.botao} ${s.branco} ${s.contorno}`}>Comparar todos os recursos<Plus size={18} /></summary>
          <div role="group" aria-label="Plano da comparação" className={`${s.trilho} ${s.trilhoClaro} ${s.escolhePlano}`}>
            {PLANOS.map((p, i) => <button key={p.id} type="button" aria-pressed={i === visto} onClick={() => setVisto(i)}>{p.nome}</button>)}
          </div>
          <div className={s.rolagem} tabIndex={0} role="region" aria-label="Comparação dos planos">
            <table className={`${s.tabela} ${s.tabelaPlanos}`}>
              <thead><tr><th scope="col">Recurso</th>{PLANOS.map((p, i) => <th key={p.id} scope="col" data-visto={i === visto}>{p.nome}</th>)}</tr></thead>
              <tbody>{RECURSOS_POR_PLANO.map(([nome, ...v]) => <tr key={nome}><th scope="row">{nome}</th>{v.map((x, i) => <td key={i} data-visto={i === visto} className={x === 'Não' ? s.nao : ''}>{x}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </details>
      </div>
    </section>
  )
}

export function Site() {
  const raiz = useRef<HTMLDivElement>(null)
  useMovimento(raiz)
  const { logado, comecar, plano } = useDestino()
  const textoComecar = logado ? 'Abrir o sistema' : 'Começar grátis'

  return (
    <div ref={raiz} className={s.site} id="topo">
      <a href="#jornada" className={s.pular}>Pular para o conteúdo</a>
      <div className={`${s.palco} ${s.topo}`}>
        <header className={s.margem}>
          <div className={s.barra}>
            <a href="#topo" className={s.logo}><img src="/site/logo-claro.svg" alt="Clinical 360" width={148} height={27} /></a>
            <nav aria-label="Principal" className={s.menu}>{MENU.map(([t, h]) => <a key={h} href={h}>{t}</a>)}</nav>
            <div className={s.acoes}>
              {!logado && <Link href="/login">Entrar</Link>}
              <Link href={comecar} className={`${s.botao} ${s.branco} ${s.menor} ${logado ? '' : s.soLargo}`}>{textoComecar}</Link>
              <MenuCelular comecar={comecar} textoComecar={textoComecar} />
            </div>
          </div>
        </header>
        <main className={`${s.margem} ${s.abertura}`}>
          <h1>A consulta termina com o prontuário pronto</h1>
          <p>Agenda, recepção, prontuário com IA, receita, teleconsulta e convênios em um só sistema para a sua clínica.</p>
          <div className={s.dupla}>
            <Link href={comecar} className={`${s.botao} ${s.branco}`}>{textoComecar}</Link>
            <a href="#consulta" className={`${s.botao} ${s.transparente}`}><Play size={19} />Ver uma consulta</a>
          </div>
          <p className={s.nota}>10 consultas com IA por mês, sem cartão.</p>
        </main>
        <div className={s.cena}>
          <img src="/site/topo-consultorio.jpg" width={2400} height={2150} fetchPriority="high" alt="Clinical 360 em um consultório: prontuário no monitor, receita no tablet e conversa com a Sofia no celular" />
          <div className={s.sombra} />
        </div>
        <div className={s.luz} aria-hidden />
      </div>

      <section aria-label="Integrações" className={`${s.margem} ${s.integracoes}`}>
        <ul className={s.largura}>
          {INTEGRACOES.map(i => <li key={i.titulo}><i.icone size={24} /><div><b>{i.titulo}</b><p>{i.texto}</p></div></li>)}
        </ul>
      </section>

      <section id="jornada" className={`${s.secao} ${s.margem}`}>
        <div className={`${s.largura} ${s.jornada}`}>
          <div className={s.cabeca}>
            <h2 className={s.h2}>Do primeiro contato ao fechamento do mês</h2>
            <p className={s.lead}>Cada etapa do paciente alimenta a seguinte. Ninguém digita a mesma informação duas vezes.</p>
          </div>
          {ANTES.map((e, i) => <BlocoEtapa key={e.titulo} e={e} invertido={i % 2 === 1} />)}
          <Consulta />
          {DEPOIS.map((e, i) => <BlocoEtapa key={e.titulo} e={e} invertido={i % 2 === 1} />)}
        </div>
      </section>

      <section id="modulos" className={`${s.secao} ${s.margem}`}>
        <div className={s.largura}>
          <h2 className={s.h2}>Tudo o que a rotina da clínica pede</h2>
          <div className={s.modulos}>
            {MODULOS.map((m, i) => (
              <div key={m.titulo} className={`${s.cartao} ${s.luzCartao} ${s.modulo}`} style={ordem(i)}>
                <h3>{m.titulo}</h3><p>{m.texto}</p>
                <ul>{m.itens.map(it => <li key={it.titulo}><it.icone size={24} /><div><b>{it.titulo}</b><p>{it.texto}</p></div></li>)}</ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-label="Comparação" className={`${s.secao} ${s.margem}`}>
        <div className={s.largura}>
          <h2 className={s.h2}>Um sistema no lugar de cinco ferramentas</h2>
          <div className={`${s.entra} ${s.rolagem} ${s.comparacao}`} tabIndex={0} role="region" aria-label="Ferramentas separadas e Clinical 360">
            {/* No celular cada linha vira um cartão; os papéis explícitos mantêm a tabela para o leitor de tela */}
            <table role="table" className={`${s.tabela} ${s.tabelaAzul}`}>
              <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Tarefa</th><th role="columnheader" scope="col">Ferramentas separadas</th><th role="columnheader" scope="col">Com a Clinical 360</th></tr></thead>
              <tbody role="rowgroup">{COMPARACAO.map(([a, b, c], i) => <tr key={a} role="row" style={ordem(i)}><th role="rowheader" scope="row">{a}</th><td role="cell">{b}</td><td role="cell">{c}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      </section>

      <Perfis />

      <section id="seguranca" className={`${s.entra} ${s.escuro}`}>
        <div className={s.margem}>
          <div className={`${s.largura} ${s.seguranca}`}>
            <div className={s.foto} style={{ aspectRatio: '16 / 15' }}><img src="/site/seguranca-cadeado.jpg" alt="Cadeado metálico com o símbolo da Clinical 360" loading="lazy" /></div>
            <div>
              <h2 className={s.h2}>A IA sugere.<br />O médico aprova.</h2>
              <p className={s.lead}>Nada fecha no prontuário sem a sua assinatura, e cada pessoa vê só o que precisa.</p>
              <ul>{SEGURANCA.map(i => <li key={i.titulo}><i.icone size={27} /><div><b>{i.titulo}</b><p>{i.texto}</p></div></li>)}</ul>
            </div>
          </div>
        </div>
      </section>

      <section id="migracao" aria-label="Trocar de sistema" className={`${s.margem} ${s.respiro}`}>
        <div className={`${s.largura} ${s.entra} ${s.luzCartao} ${s.azul} ${s.migracao}`}>
          <div>
            <h2 className={s.h2}>Troque de sistema em cerca de 48 horas</h2>
            <p>A migração é feita pela nossa equipe e não tem custo.</p>
            <a href={WHATSAPP} {...externo(WHATSAPP)} className={`${s.botao} ${s.branco}`}><MessageCircle size={19} />Falar com a equipe</a>
          </div>
          <ol>
            {([['Você envia os dados', 'Pacientes, prontuários e agenda exportados do sistema atual.', FileUp],
              ['Nós importamos e conferimos', 'A equipe organiza os registros e valida com você antes de publicar.', ClipboardCheck],
              ['A clínica começa a usar', 'Acesso pelo navegador, sem instalar nada em cada computador.', Play]] as const).map(([t, d, I], i) => (
              <li key={t} style={ordem(i)}><span aria-hidden>{i + 1}</span><div><h3>{t}</h3><p>{d}</p></div><I size={27} /></li>
            ))}
          </ol>
        </div>
      </section>

      <Planos destino={id => (id === 'gratis' ? comecar : plano)} />

      <section id="duvidas" className={`${s.secao} ${s.margem}`}>
        <div className={`${s.largura} ${s.duvidas}`}>
          <div>
            <h2 className={s.h2}>Dúvidas frequentes</h2>
            <p className={s.lead}>Não achou a resposta? Fale com a equipe.</p>
            <a href={`mailto:${EMAIL}`} className={`${s.botao} ${s.branco} ${s.contorno}`}><Mail size={19} />{EMAIL}</a>
          </div>
          <div className={`${s.cartao} ${s.perguntas}`}>
            {DUVIDAS.map(([q, r], i) => <details key={q} open={i === 1}><summary>{q}<Plus size={20} color="#3F6BDA" /></summary><p>{r}</p></details>)}
          </div>
        </div>
      </section>

      <section aria-label="Começar" className={`${s.palco} ${s.final}`}>
        <img src="/site/chamada-final.jpg" alt="" loading="lazy" />
        <div className={s.sombra} />
        <div className={s.luz} aria-hidden />
        <div className={s.margem}><div className={s.largura}>
          <h2>Faça a próxima consulta sem digitar</h2>
          <p>Crie a conta e atenda ainda hoje. Sem cartão.</p>
          <div className={s.dupla}>
            <Link href={comecar} className={`${s.botao} ${s.branco}`}>{textoComecar}</Link>
            <a href={WHATSAPP} {...externo(WHATSAPP)} className={`${s.botao} ${s.transparente}`}><MessageCircle size={19} />Falar no WhatsApp</a>
          </div>
        </div></div>
      </section>

      <footer className={s.rodape}>
        <div>
          <div className={s.largura}>
            <div className={s.contato}>
              <p>Fale com quem conhece a rotina da clínica</p>
              <div className={s.dupla}>
                <a href={WHATSAPP} {...externo(WHATSAPP)} className={`${s.botao} ${s.cheio}`}><MessageCircle size={20} />{TELEFONE}</a>
                <a href={`mailto:${EMAIL}`} className={`${s.botao} ${s.branco} ${s.contorno}`}><Mail size={20} />{EMAIL}</a>
              </div>
            </div>
            <div className={s.colunas}>
              {RODAPE.map(c => <div key={c.titulo}><h3>{c.titulo}</h3>{c.links.map(([t, h]) => <a key={t} href={h} {...externo(h)}>{t}</a>)}</div>)}
            </div>
            <div className={s.legal}>
              <p suppressHydrationWarning>© {new Date().getFullYear()} Clinical 360. Clinical Lab Ltda, CNPJ 47.206.210/0001-02<br />Avenida Ibirapuera, 2907, Indianópolis, São Paulo, SP, 04029-200</p>
              <nav aria-label="Páginas legais">
                <Link href="/privacidade">Privacidade</Link><Link href="/termos">Termos de uso</Link>
                <a href={`mailto:${EMAIL_PRIVACIDADE}`}>Encarregado de dados</a>
                <a href="#topo" className={`${s.botao} ${s.branco} ${s.contorno} ${s.menor}`}><ArrowUp size={17} />Voltar ao topo</a>
              </nav>
            </div>
            <img src="/site/marca-rodape.svg" width={158} height={29} alt="" className={s.marca} loading="lazy" />
          </div>
        </div>
      </footer>
    </div>
  )
}
