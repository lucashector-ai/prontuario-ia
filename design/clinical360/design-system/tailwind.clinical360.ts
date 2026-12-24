// Preset para o Tailwind 3. Em tailwind.config.ts: presets: [clinical360]
// As cores apontam para tokens.css, então importe tokens.css no globals.css.
import type { Config } from 'tailwindcss';

const v = (n: string) => `var(--${n})`;

const clinical360: Partial<Config> = {
  theme: {
    extend: {
      fontFamily: { sans: ['var(--fonte)'] },
      colors: {
        texto: { DEFAULT: v('texto'), 2: v('texto-2'), 3: v('texto-3') },
        icone: v('icone'),
        azul: { DEFAULT: v('azul'), passar: v('azul-passar'), texto: v('azul-texto'), suave: v('azul-suave') },
        cartao: v('cartao'), painel: v('painel'), apagado: v('apagado'), selecao: v('selecao'),
        linha: v('linha'), contorno: { DEFAULT: v('contorno'), forte: v('contorno-forte') },
        tinta: v('tinta'), noite: { DEFAULT: v('noite'), texto: v('noite-texto') }, 'acao-escura': v('acao-escura'),
        opcao: { DEFAULT: v('sobre-azul-opcao'), passar: v('sobre-azul-opcao-passar') },
        ok: { DEFAULT: v('ok'), ponto: v('ok-ponto') },
        atencao: { DEFAULT: v('atencao'), ponto: v('atencao-ponto'), fundo: v('atencao-fundo') },
        erro: { DEFAULT: v('erro'), ponto: v('erro-ponto') },
        andamento: { DEFAULT: v('andamento'), ponto: v('andamento-ponto') },
        desligar: v('desligar'),
      },
      backgroundImage: { fundo: v('fundo'), 'tela-azul': v('tela-azul') },
      borderRadius: { 6: '6px', 8: '8px', 10: '10px', 12: '12px', 16: '16px', 20: '20px' },
      fontSize: {
        12: ['12px', '1.4'], 12.5: ['12.5px', '1.4'], 13: ['13px', '1.45'], 13.5: ['13.5px', '1.45'],
        15: ['15px', '1.4'], 17: ['17px', '1.45'], 24: ['24px', '1.3'], 26: ['26px', '1.2'],
        'azul-titulo': ['clamp(38px, 5vw, 72px)', '1.04'],
        'azul-destaque': ['clamp(44px, 6.4vw, 92px)', '1.04'],
        'azul-numero': ['clamp(96px, 17vw, 236px)', '0.95'],
      },
      letterSpacing: { corpo: '-0.011em', titulo: '-0.02em', nome: '-0.035em', tela: '-0.045em', numero: '-0.065em' },
      transitionTimingFunction: { marca: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    },
  },
};

export default clinical360;
