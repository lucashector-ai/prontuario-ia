// Cores e medidas do design (design/clinical360/design-system). Os valores moram em app/globals.css.
const v = n => `var(--${n})`
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,ts,jsx,tsx}', './components/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['var(--fonte)'] },
      colors: {
        texto: { DEFAULT: v('texto'), 2: v('texto-2'), 3: v('texto-3') }, icone: v('icone'),
        azul: { DEFAULT: v('azul'), passar: v('azul-passar'), texto: v('azul-texto'), suave: v('azul-suave') },
        cartao: v('cartao'), painel: v('painel'), apagado: v('apagado'), selecao: v('selecao'), linha: v('linha'),
        contorno: { DEFAULT: v('contorno'), forte: v('contorno-forte') },
        tinta: v('tinta'), noite: { DEFAULT: v('noite'), texto: v('noite-texto') }, desligar: v('desligar'),
        ok: { DEFAULT: v('ok'), ponto: v('ok-ponto') }, erro: { DEFAULT: v('erro'), ponto: v('erro-ponto') },
        atencao: { DEFAULT: v('atencao'), ponto: v('atencao-ponto'), fundo: v('atencao-fundo') },
      },
      transitionTimingFunction: { marca: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    },
  },
  plugins: [],
}
