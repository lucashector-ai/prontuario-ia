'use client'
/** Moldura dos textos legais (Termos de Uso e Política de Privacidade). Só aparência: o texto fica em cada página. */
import { useRouter } from 'next/navigation'
import { Icon } from '@/components/ui'
import { ChevronLeft } from '@/components/icones'

const CSS = `
.leg { min-height: 100vh; background: #fff; color: var(--texto); }
.leg-topo { position: sticky; top: 0; z-index: 100; background: #fff; border-bottom: 1px solid var(--linha); }
.leg-topo > div { max-width: 1120px; margin: 0 auto; padding: 0 24px; height: 60px; display: flex; align-items: center; justify-content: space-between; }
.leg-topo button { border: 0; background: none; padding: 0; min-height: 40px; font: inherit; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
.leg-folha { max-width: 720px; margin: 0 auto; padding: 56px 24px 72px; }
.leg-cab { padding-bottom: 28px; margin-bottom: 36px; border-bottom: 1px solid var(--linha); }
.leg-cab h1 { margin: 6px 0 14px; font-size: 34px; font-weight: 600; letter-spacing: -.03em; line-height: 1.15; text-wrap: balance; }
.leg-cab p { margin: 0; font-size: 16px; line-height: 1.6; color: var(--texto-2); }
.leg-cab p.leg-menor { font-size: 13px; color: var(--texto-3); }
.leg-corpo h2 { font-size: 20px; font-weight: 600; letter-spacing: -.02em; line-height: 1.35; margin: 40px 0 10px; }
.leg-corpo h2:first-child { margin-top: 0; }
.leg-corpo h3 { font-size: 15.5px; font-weight: 600; margin: 24px 0 6px; }
.leg-corpo p, .leg-corpo ul { font-size: 15px; line-height: 1.7; color: var(--texto-2); margin: 0 0 14px; }
.leg-corpo ul { padding-left: 20px; list-style: disc; } .leg-corpo li { margin-bottom: 6px; }
.leg-corpo strong { font-weight: 600; color: var(--texto); }
.leg-corpo a { color: var(--azul-texto); text-decoration: underline; text-underline-offset: 2px; }
.leg-corpo table { width: 100%; border-collapse: separate; border-spacing: 0; margin: 14px 0 22px; font-size: 13.5px; }
.leg-corpo th { height: 34px; padding: 0 12px; text-align: left; font-weight: 400; font-size: 13px; color: var(--texto-2); background: var(--apagado); }
.leg-corpo th:first-child { border-radius: 10px 0 0 10px; } .leg-corpo th:last-child { border-radius: 0 10px 10px 0; }
.leg-corpo td { padding: 11px 12px; line-height: 1.5; vertical-align: top; color: var(--texto-2); border-bottom: 1px solid var(--linha); }
.leg-aviso { margin: 18px 0 22px; padding: 14px 18px; border-radius: 12px; background: var(--apagado); }
.leg-corpo .leg-aviso p { margin: 0; font-size: 14px; }
.leg-rodape { padding: 24px; border-top: 1px solid var(--linha); font-size: 12.5px; line-height: 1.5; text-align: center; color: var(--texto-3); }
@media (max-width: 760px) {
  .leg-topo > div { padding: 0 16px; }
  .leg-folha { padding: 32px 16px 48px; }
  .leg-cab h1 { font-size: 27px; }
  .leg-corpo th, .leg-corpo td { padding-left: 8px; padding-right: 8px; overflow-wrap: break-word; }
}
`

export function MolduraLegal({ nome, titulo, resumo, versao, rodape, children }: {
  nome: string; titulo: string; resumo: string; versao: string; rodape: string; children: React.ReactNode
}) {
  const router = useRouter()
  return (
    <div className="leg">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <nav className="leg-topo">
        <div>
          <button type="button" onClick={() => router.push('/')} style={{ fontSize: 13.5, color: 'var(--texto-2)' }}><Icon icon={ChevronLeft} size={16} />Voltar</button>
          <button type="button" onClick={() => router.push('/')} aria-label="Página inicial"><img src="/logo-clinical-360.svg" alt="Clinical 360" style={{ height: 24 }} /></button>
        </div>
      </nav>
      <main className="leg-folha">
        <header className="leg-cab">
          <p className="leg-menor">{nome}</p>
          <h1>{titulo}</h1>
          <p>{resumo}</p>
          <p className="leg-menor" style={{ marginTop: 16 }}>{versao}</p>
        </header>
        <div className="leg-corpo">{children}</div>
      </main>
      <footer className="leg-rodape">{rodape}</footer>
    </div>
  )
}
