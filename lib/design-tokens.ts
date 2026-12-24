/**
 * Design Tokens — ponto único de verdade para cores, raios e sombras da plataforma.
 *
 * Use SEMPRE os tokens semânticos (tokens.bg.page, tokens.brand.primary, etc.)
 * em vez de hex literais espalhados pelo código.
 *
 * Se um valor visual precisar mudar, altera AQUI e o resto da plataforma acompanha.
 */

export const tokens = {
  // ── Backgrounds ────────────────────────────────────────────────────────
  bg: {
    page: '#F4F6F8',           // fundo da plataforma e páginas
    card: '#FFFFFF',           // fundo de cards / superfícies elevadas
    cardSubtle: '#F9FAFB',     // cards aninhados / itens em listas
    hover: '#F8F9FA',          // hover de items clicáveis
    hoverStrong: '#F1F3F5',    // hover mais marcante
    overlay: 'rgba(20,30,50,0.28)',// modais / overlays
    muted: '#F5F6F7',          // áreas neutras (tabelas, sub-headers)
    chatPattern: '#E5DDD5',    // fundo padrão whatsapp (chat)
    chatBg: '#F0F2F5',         // fundo lista de chats
  },

  // ── Borders ────────────────────────────────────────────────────────────
  border: {
    default: '#E7E9EC',        // border padrão (inputs, cards)
    subtle: '#EEF0F2',         // bordas de cards/inputs e separadores — visível e suave
    strong: '#D9DDE2',         // borders mais marcantes
    muted: '#EFF0F2',          // border alternativa neutra
    focus: '#3F6BDA',          // border de foco (alinhada à brand)
    chat: '#D1D7DB',           // bordas em UI estilo whatsapp
    chatStrong: '#54656F',     // ícones/headers chat
  },

  // ── Text ───────────────────────────────────────────────────────────────
  text: {
    primary: '#1D1D1F',        // texto principal
    secondary: '#5E5E63',      // texto secundário / labels
    tertiary: '#717176',       // placeholder, texto auxiliar
    quaternary: '#717176',     // metadados muito leves
    inverse: '#FFFFFF',        // texto sobre fundos coloridos
    muted: '#45454B',          // textos médios alternativos
    strong: '#2C2C30',         // textos enfáticos não-primary
    chatPrimary: '#111B21',    // estilo whatsapp
    chatSecondary: '#667781',  // metadados chat
    chatHeader: '#41525D',
    slate900: '#0F172A',
    slate800: '#1E293B',
    slate700: '#334155',
    slate600: '#475569',
    slate500: '#64748B',
    slate400: '#94A3B8',
    slate300: '#CBD5E1',
    slate200: '#E2E8F0',
  },

  // ── Marca (azul) ──────────────────────────────────────────────────────
  brand: {
    primary: '#3F6BDA',        // azul da marca
    primaryHover: '#3560CB',   // hover do botão
    primaryDark: '#3257BE',    // tons mais escuros
    primaryDarker: '#2B4BA6',
    primaryDeep: '#1D2A44',
    primaryLight: '#F0F3FA',   // bg leve (badges, hover suave)
    primaryLighter: '#F0F3FA', // bg de chips/cards da marca
    primarySubtle: '#F0F3FA',  // bg ainda mais leve
    primaryAccent: '#B7C8F0',  // bordas/accents da marca
    primaryAccentSoft: '#D3DEF7',
    primaryAccentLight: '#E3EAFA',
    primarySoftBg: '#F7F9FD',
    primaryDarkText: '#3257BE',
    legacyGreenDark: '#177245', // valor herdado de variável CSS antiga
  },

  // ── Status (semântico) ─────────────────────────────────────────────────
  status: {
    success: '#177245',
    successHover: '#15803D',
    successDark: '#166534',
    successDarker: '#14532D',
    successDeep: '#1E3A2F',
    successText: '#177245',
    successLight: '#BFE3D1',
    successLightAlt: '#BFE3D1',
    successBg: '#EAF6F0',
    successBgAlt: '#EAF6F0',
    successBgSoft: '#EAF6F0',
    successBgChat: '#D9FDD3',

    warning: '#945600',
    warningAlt: '#DB8A1C',
    warningStrong: '#945600',
    warningText: '#945600',
    warningTextAlt: '#945600',
    warningTextStrong: '#945600',
    warningTextDark: '#7A4700',
    warningLight: '#F3DDB8',
    warningLightAlt: '#F3DDB8',
    warningLightSoft: '#FDF6EA',
    warningLightSofter: '#FCD34D',
    warningBg: '#FDF6EA',
    warningBgAlt: '#FDF6EA',
    warningBgSoft: '#FDF6EA',
    warningBgIvory: '#FDF6EA',
    warningAmber: '#DB8A1C',
    warningAmberStrong: '#945600',
    warningOrange: '#DB8A1C',
    warningOrangeSoft: '#FDF6EA',
    warningOrangePeach: '#F5DEB6',

    danger: '#B93127',
    dangerHover: '#A32A21',
    dangerDark: '#B93127',
    dangerDarker: '#7F1D1D',
    dangerText: '#B93127',
    dangerLight: '#F2CBC7',
    dangerLightAlt: '#EDB5B0',
    dangerBg: '#FCEFEE',
    dangerBgAlt: '#FCEFEE',
    dangerSoft: '#D9534A',
    dangerStrong: '#D9534A',
    dangerCrimson: '#D9534A',
    dangerHotPink: '#F15C6D',

    info: '#3F6BDA',
    infoStrong: '#3257BE',
    infoDark: '#3257BE',
    infoDarker: '#2B4BA6',
    infoLight: '#D3DEF7',
    infoLighter: '#E3EAFA',
    infoBg: '#F0F3FA',
    infoBgAlt: '#F0F3FA',
    infoSky: '#0EA5E9',
    infoSkyStrong: '#0284C7',
    infoSkyDark: '#0369A1',
    infoSkyDarker: '#075985',
    infoSkyBg: '#E0F2FE',
    infoSkyBgSoft: '#F0F9FF',
    infoSkyMid: '#BAE6FD',
    infoBlue: '#60A5FA',
    infoBlueLight: '#93C5FD',
    infoBlueDeepest: '#0066CC',
    infoBlueElectric: '#0099FF',
    infoBluePastel: '#D1E7FF',
    infoCyan: '#0891B2',
    infoCyanBg: '#CFFAFE',
    infoTeal: '#0D9488',
    infoTealLight: '#99F6E4',
    infoTealBg: '#F0FDFA',
  },

  // ── Tipos de agendamento ───────────────────────────────────────────────
  appointment: {
    consulta:     { dot: '#3F6BDA', bg: '#DCE8FC', text: '#173F7C', border: '#C5D8F8' },
    retorno:      { dot: '#2E9E68', bg: '#DBF0E8', text: '#174F3F', border: '#C2E4D7' },
    teleconsulta: { dot: '#7A68C9', bg: '#E7E1F8', text: '#46358A', border: '#D6CDF1' },
    exame:        { dot: '#DB8A1C', bg: '#F9EAD5', text: '#6B4110', border: '#F1DABA' },
    urgencia:     { dot: '#D9534A', bg: '#FCE4E2', text: '#8E241C', border: '#F2CBC7' },
  },

  // ── Whatsapp (UI estilo nativo) ───────────────────────────────────────
  whatsapp: {
    green: '#00A884',
    greenLight: '#25D366',
    greenDark: '#075E54',
    greenDeep: '#128C7E',
    greenTeal: '#53BDEB',
    bubble: '#D9FDD3',
    bubbleBorder: '#86EFAC',
    chatBg: '#F0F2F5',
    chatPattern: '#E5DDD5',
    headerBg: '#F0F2F5',
    panelBg: '#F5F6F6',
    border: '#D1D7DB',
    iconHeader: '#54656F',
    iconMuted: '#667781',
    metadata: '#AEBAC1',
    inputBorder: '#E9EDEF',
    listHover: '#F5F6F6',
    dfe: '#DFE5E7',
  },

  // ── Outros / Marcas ────────────────────────────────────────────────────
  external: {
    google: '#4285F4',
    googleAlt: '#34A853',
    googleYellow: '#FBBC05',
    googleRed: '#EA4335',
    facebookGrad1: '#FD5949',
    facebookGrad2: '#D6249F',
    instagramPink: '#DB2777',
    instagramPinkSoft: '#FCE7F3',
    instagramPinkText: '#BE185D',
    pinkAccent: '#EC4899',
    purpleViolet: '#9333EA',
    blueElectric: '#6161FF',
    grayApple: '#1F0000',
  },

  // ── Neutros (escala neutral / zinc) ────────────────────────────────────
  neutral: {
    50: '#F2F2F2',
    100: '#F5F5F5',
    150: '#F0F0F0',
    200: '#E5E5E5',
    300: '#D4D4D4',
    400: '#A3A3A3',
    500: '#737373',
    600: '#525252',
    700: '#404040',
    800: '#262626',
    900: '#0A0A0A',
    zinc500: '#71717A',
    gray100: '#F3F4F6',
    gray200: '#E5E7EB',
    gray300: '#D1D5DB',
    gray400: '#9CA3AF',
    gray500: '#6B7280',
    gray600: '#4B5563',
    gray700: '#374151',
    gray800: '#1F2937',
    gray900: '#111827',
    grayBg: '#F9FAFB',
    grayWhiteSmoke: '#F8F9FA',
    grayPaper: '#F8FAFB',
    grayMist: '#F8FAFC',
    grayChrome: '#C1C9CD',
    purplePastel: '#E0D4FF',
  },

  // ── Misc / accents extras ─────────────────────────────────────────────
  accent: {
    lime: '#84CC16',
    limeStrong: '#65A30D',
    yellow: '#EAB308',
    emerald: '#10B981',
    emeraldMid: '#34D399',
    emeraldBg: '#D1FAE5',
    violet: '#A78BFA',
    violetSoft: '#C4B5FD',
    blueRoyal: '#285AEB',
  },

  // ── Paleta de dados (gráficos). O nome é herdado; a cor principal é o azul da marca.
  data: {
    purple: 'oklch(0.56 0.17 264)',  // azul da marca
    pink: 'oklch(0.58 0.12 292)',    // violeta frio (teleconsulta)
    green: 'oklch(0.62 0.12 157)',
    orange: 'oklch(0.70 0.14 66)',
    blue: 'oklch(0.74 0.10 258)',    // azul claro
  },

  // ── Superfícies escuras (coluna da TV, painel lateral da chamada) ──────
  night: { 900: '#10192B', 800: '#1A2130', 700: '#263044', 600: '#36425A', texto: '#C3CAD8' },

  // ── Modo azul: telas de um momento só (ver components/azul) ────────────
  azul: {
    tela: 'linear-gradient(180deg, #4C74DE, #3F62C4)',
    opcao: 'rgba(255,255,255,0.14)',
    opcaoPassar: 'rgba(255,255,255,0.24)',
    trilho: 'rgba(255,255,255,0.22)',
    tinta: '#1D2A44',
    acaoEscura: '#10192B',
    desligar: '#D9463C',
  },

  font: {
    sans: "var(--font-sans), 'Inter', system-ui, sans-serif",
    mono: "var(--font-sans), 'Inter', system-ui, sans-serif", // números usam a mesma fonte, com algarismos tabulares
  },

  motion: {
    spring: 'cubic-bezier(.2,.8,.2,1)',
  },

  // ── Radii ──────────────────────────────────────────────────────────────
  radius: {
    sm: 6,
    md: 8,
    lg: 10,
    input: 10,  // botões e campos
    xl: 14,     // menus / popovers
    '2xl': 16,  // cards
    '3xl': 20,  // painéis, modais
    full: 9999,
  },

  // ── Shadows ────────────────────────────────────────────────────────────
  // Cartões não têm sombra. Sombra só no que flutua (menus, busca, janelas).
  shadow: {
    sm: '0 0 0 1px rgba(20,30,50,0.06), 0 1px 2px rgba(20,30,50,0.04)',  // item ativo do menu
    md: '0 1px 3px rgba(0,0,0,0.07), 0 0 0 1px rgba(0,0,0,0.045)',       // aba ativa
    lg: '0 18px 44px -14px rgba(20,30,50,0.22)',
    modal: '0 30px 80px -20px rgba(20,30,50,0.36)',
    card: 'none',
    cardHover: 'none',
    accent: 'none',
    island: 'none',
    focusRing: '0 0 0 3px rgba(63,107,218,0.14)',
  },
} as const

/** Tom claro de uma cor da paleta: tint(tokens.data.green, 0.1). Aceita oklch e hex. */
export function tint(cor: string, alpha = 0.1) {
  return cor.startsWith('oklch') ? cor.replace(')', ` / ${alpha})`) : `color-mix(in srgb, ${cor} ${Math.round(alpha * 100)}%, transparent)`
}

// Aliases convenientes para imports menores
export const colors = {
  bg: tokens.bg,
  text: tokens.text,
  brand: tokens.brand,
  status: tokens.status,
  border: tokens.border,
  whatsapp: tokens.whatsapp,
  neutral: tokens.neutral,
  appointment: tokens.appointment,
}

export type Tokens = typeof tokens
