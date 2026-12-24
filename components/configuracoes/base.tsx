'use client'
/**
 * Peças das telas de Configurações: painel branco com título, blocos separados por linha,
 * linhas de lista e tabela. Usadas em Clínica, Equipe, Modelos, Dicionário, Planos, Perfil e LGPD.
 */
import React from 'react'
import { tokens as T } from '@/lib/design-tokens'

const CSS = `
.cfg { padding: 20px 24px 24px 16px; display: flex; flex-direction: column; gap: 16px; min-width: 0; box-sizing: border-box; }
.cfg-painel { background: #fff; border: 1px solid ${T.border.default}; border-radius: 16px; padding: 30px 32px 32px; min-width: 0; }
.cfg-dentro { max-width: 720px; }
.cfg-painel[data-largo] .cfg-dentro { max-width: none; }
.cfg-cab { display: flex; align-items: flex-start; gap: 12px 16px; flex-wrap: wrap; padding-bottom: 20px; border-bottom: 1px solid var(--linha); }
.cfg-cab > div:first-child { flex: 1 1 260px; min-width: 0; }
.cfg-cab h2 { margin: 0; font-size: 20px; font-weight: 600; letter-spacing: -.02em; line-height: 1.3; color: var(--texto); }
.cfg-cab p, .cfg-bloco-cab p { margin: 4px 0 0; font-size: 13.5px; line-height: 1.5; color: var(--texto-2); }
.cfg-corpo { padding-top: 24px; display: flex; flex-direction: column; gap: 20px; }
.cfg-bloco { display: flex; flex-direction: column; gap: 16px; min-width: 0; scroll-margin-top: 16px; }
.cfg-bloco + .cfg-bloco { border-top: 1px solid var(--linha); padding-top: 24px; margin-top: 4px; }
.cfg-bloco-cab { display: flex; align-items: flex-start; gap: 10px 16px; flex-wrap: wrap; }
.cfg-bloco-cab > div:first-child { flex: 1 1 240px; min-width: 0; }
.cfg-bloco-cab h3 { margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -.01em; color: var(--texto); }
.cfg-bloco-cab p { font-size: 13px; color: var(--texto-3); margin-top: 2px; }
.cfg-duas { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 18px 16px; }
.cfg-tres { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 18px 16px; }
.cfg-toda { grid-column: 1 / -1; }
.cfg-acoes { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.cfg-lista { display: flex; flex-direction: column; }
.cfg-linha { display: flex; align-items: center; gap: 10px 14px; min-height: 48px; padding: 8px 0; box-sizing: border-box; border-bottom: 1px solid var(--linha); font-size: 13.5px; color: var(--texto-2); }
.cfg-linha:last-child { border-bottom: 0; }
.cfg-linha .corpo { flex: 1; min-width: 0; }
.cfg-linha .nome { display: block; font-weight: 500; color: var(--texto); overflow: hidden; text-overflow: ellipsis; }
.cfg-linha small, .cfg-tab small { display: block; font-size: 12.5px; line-height: 1.45; color: var(--texto-3); }
.cfg-tab { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 13.5px; font-variant-numeric: tabular-nums; }
.cfg-tab th { height: 34px; padding: 0 8px; text-align: left; font-weight: 400; font-size: 13px; color: var(--texto-2); background: var(--apagado); white-space: nowrap; }
.cfg-tab th:first-child { border-radius: 10px 0 0 10px; } .cfg-tab th:last-child { border-radius: 0 10px 10px 0; }
.cfg-tab td { height: 46px; padding: 4px 8px; box-sizing: border-box; border-bottom: 1px solid var(--linha); color: var(--texto-2); }
.cfg-tab tbody tr:last-child td { border-bottom: 0; }
.cfg-tab .nome { font-weight: 500; color: var(--texto); }
.cfg-tab .num { text-align: right; }
.cfg-tab .so-curto { display: none; }
.cfg-tab .fim { text-align: right; white-space: nowrap; }
.cfg-apoio { margin: 0; font-size: 13px; line-height: 1.5; color: var(--texto-3); }
.cfg-link { padding: 0; border: 0; background: none; font: inherit; font-size: 13px; font-weight: 500; color: var(--azul-texto); cursor: pointer; }
.cfg-link:hover { text-decoration: underline; }
.cfg-opcoes { display: grid; grid-template-columns: repeat(auto-fit,minmax(200px,1fr)); gap: 10px; }
.cfg-opcao { padding: 12px 14px; border-radius: 10px; border: 1px solid ${T.border.default}; background: #fff; text-align: left; font: inherit; cursor: pointer; }
.cfg-opcao b { display: block; font-size: 13.5px; font-weight: 500; color: var(--texto); }
.cfg-opcao span { display: block; margin-top: 2px; font-size: 12.5px; color: var(--texto-3); }
.cfg-opcao[aria-pressed="true"] { border-color: var(--azul); background: var(--azul-suave); }
/* O seletor de especialidade é de outra área; aqui ele fica do tamanho dos outros campos. */
.cfg-esp input { height: 38px; padding: 0 12px !important; font-size: 13.5px !important; border-radius: 10px !important; }
@media (max-width: 1180px) and (min-width: 761px) { .cfg-painel { padding: 24px; } }
@media (max-width: 1023px) { .cfg { padding: 16px; } }
@media (max-width: 760px) {
  .cfg { gap: 12px; }
  .cfg-painel { padding: 18px 16px 20px; }
  .cfg-cab h2 { font-size: 18px; }
  .cfg-duas, .cfg-tres { grid-template-columns: minmax(0,1fr); gap: 16px; }
  .cfg-tab .so-largo { display: none; } .cfg-tab .so-curto { display: inline; }
  .cfg-link { min-height: 40px; }
}
`

/** Moldura da página de configuração (já com o estilo). */
export function PaginaConfig({ children }: { children: React.ReactNode }) {
  return <div className="cfg"><style dangerouslySetInnerHTML={{ __html: CSS }} />{children}</div>
}

/** Painel branco: título grande, uma linha de explicação e o conteúdo. `largo` solta a largura de leitura. */
export function Painel({ titulo, descricao, acao, largo, children }: {
  titulo: string; descricao?: React.ReactNode; acao?: React.ReactNode; largo?: boolean; children?: React.ReactNode
}) {
  return (
    <section className="cfg-painel" data-largo={largo || undefined} aria-label={titulo}>
      <div className="cfg-dentro">
        <div className="cfg-cab">
          <div><h2>{titulo}</h2>{descricao && <p>{descricao}</p>}</div>
          {acao}
        </div>
        <div className="cfg-corpo">{children}</div>
      </div>
    </section>
  )
}

/** Parte de um painel, separada da anterior por uma linha. */
export function Bloco({ id, titulo, descricao, acao, children }: {
  id?: string; titulo?: string; descricao?: React.ReactNode; acao?: React.ReactNode; children?: React.ReactNode
}) {
  return (
    <div className="cfg-bloco" id={id}>
      {(titulo || acao) && (
        <div className="cfg-bloco-cab">
          <div>{titulo && <h3>{titulo}</h3>}{descricao && <p>{descricao}</p>}</div>
          {acao}
        </div>
      )}
      {children}
    </div>
  )
}

export function EsqueletoConfig({ linhas = 4 }: { linhas?: number }) {
  return (
    <div aria-busy="true" aria-label="Carregando" style={{ display: 'grid', gap: 10 }}>
      {Array.from({ length: linhas }, (_, i) => <div key={i} className="c360-skel" style={{ height: 40, borderRadius: 10 }} />)}
    </div>
  )
}
