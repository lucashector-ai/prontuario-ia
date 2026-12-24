// Gera components/icones/index.tsx: nomes usados no app (herdados do Lucide) desenhados com a família Solar.
// Uso: node scripts/gerar-icones.mjs
import fs from 'node:fs'
const base = 'node_modules/@solar-icons/react/dist/icons'
const MAPA = `
Accessibility accessibility|Activity pulse|AlarmClock alarm|AlertCircle danger-circle|CircleAlert danger-circle|AlertTriangle danger-triangle|TriangleAlert danger-triangle
Archive archive-minimalistic|ArchiveRestore archive-up-minimalistic|AudioLines soundwave|Ban forbidden-circle|CircleSlash forbidden-circle|BarChart3 chart-square|ChartColumn chart-square|ChartColumnBig chart-square|Gauge chart-square
Bell bell|BellOff bell-off|BellRing bell-ring|BookA book-bookmark|BookOpen notebook-minimalistic|Bot bot|Building buildings-2|Building2 buildings-2|Network buildings-2|Cake gift|Gift gift
Calendar calendar-minimalistic|CalendarDays calendar-minimalistic|CalendarCheck calendar-check|CalendarClock calendar-date|CalendarHeart undo-left-round|CalendarPlus calendar-plus|CalendarX calendar-x|CalendarX2 calendar-x
Camera camera|CheckCircle2 check-circle|CircleCheck check-circle|CirclePlus add-circle|CircleX close-circle|XCircle close-circle|ClipboardCheck clipboard-check|ClipboardList clipboard-list|Clock clock-circle
Coins card|CreditCard card|Compass compass|ConciergeBell armchair-2|DoorOpen door-closed|Copy copy|Cpu cpu|Delete backspace|Download download-minimalistic|Droplet waterdrop|Eraser eraser|ExternalLink square-share-line|Eye eye|EyeOff eye-closed
FileBadge diploma-verified|FileDown download-minimalistic|FilePenLine pen-new-square|FileSignature pen-new-square|FileSpreadsheet document-text|FileText document-text|FileUp folder-up|FileX file-remove|FilePlus document-add|FlaskConical test-tube-minimalistic|Gavel justice-scale|Globe global
Hand hand-shake|HandCoins hand-money|Headset headphones-round|HeartPulse heart-pulse|HelpCircle question-circle|MessageCircleQuestion question-circle|History history|Hospital hospital|Hourglass hourglass-line|IdCard user-id|Image gallery-minimalistic|ImageIcon gallery-minimalistic|Inbox inbox|Info info-circle
KeyRound key-minimalistic|Keyboard keyboard|Layers layers-minimalistic|LayoutDashboard widget-2|LayoutTemplate documents-minimalistic|Lightbulb lightbulb-minimalistic|Link link-minimalistic-2|Link2 link-minimalistic-2|LinkIcon link-minimalistic-2|Link2Off unlink-minimalistic|ListChecks checklist-minimalistic|ListOrdered list-ordered|ListPlus list-plus
Lock lock-keyhole-minimalistic|LockKeyhole lock-keyhole-minimalistic|LogIn login-2|LogOut logout-2|Mail letter|MailCheck letter-opened|MailOpen letter-opened|MapPin map-point|Maximize full-screen|Maximize2 full-screen|Minimize2 quit-full-screen|Megaphone megaphone
MessageCircle chat-round-line|MessageSquare chat-round-line|MessagesSquare chat-round-line|MessageCircleReply reply|MessageSquareHeart chat-round-like|Mic *microphone|MicOff microphone-off|Monitor monitor|MonitorPlay tv|MonitorSpeaker tv|ScreenShare screencast-2
Package box-minimalistic|PackageMinus archive-up-minimalistic|PackagePlus archive-down-minimalistic|PanelLeft sidebar-minimalistic|PanelLeftClose sidebar-minimalistic|PanelLeftOpen sidebar-minimalistic|PanelRight sidebar-minimalistic|Paperclip paperclip-rounded|Pause pause|PenLine pen-2|Pencil pen-2|PencilLine pen-2
Phone phone|PhoneOff end-call-rounded|PieChart pie-chart-2|Pill pill|Pin pin|PinOff pin-off|Play play|Plug plug-circle|Unplug plug-circle|Power power|Printer printer-minimalistic|QrCode qr-code|Receipt calculator-minimalistic|ReceiptText document-text|RefreshCw refresh|RotateCw refresh|Repeat repeat|RotateCcw restart
Save diskette|ScanSearch document-medicine|ScrollText document-text|Search minimalistic-magnifier|SearchX minimalistic-magnifier-close|Send *plain|SendHorizontal *plain|ServerCrash danger-triangle|Settings2 tuning-2|SlidersHorizontal tuning-2|Shield shield-minimalistic|ShieldCheck shield-check|ShieldUser shield-user|Siren siren-rounded
Smartphone smartphone|Tablet smartphone|Smile smile-circle|Sparkles stars|Square stop|SquareCheckBig check-square|Star star|Stethoscope stethoscope|StickyNote notes-minimalistic|Sun sun-2|Tag tag|Target target|Ticket ticket|Timer stopwatch|Trash2 trash-bin-minimalistic|Type text-field|Undo2 undo-left-round|Upload upload-minimalistic
UserCheck user-check-rounded|UserPlus user-plus-rounded|UserRoundCheck user-check-rounded|UserRound user-circle|UserRoundCog shield-user|UserRoundSearch user-search|UserRoundX user-cross-rounded|UserX user-cross-rounded|Users users-group-rounded|UsersTwo users-group-two-rounded
Video videocamera|VideoOff videocamera-off|Volume2 volume-loud|VolumeX volume-cross|Wallet wallet|Wand2 magic-wand|WifiOff wi-fi-off|Wrench settings|Zap bolt
`.trim().split(/[|\n]/).map(l => l.trim().split(' '))
const LUCIDE = 'ArrowDown ArrowDownRight ArrowLeft ArrowRight ArrowUp ArrowUpDown ArrowUpRight Check CheckCheck ChevronDown ChevronLeft ChevronRight ChevronUp ChevronsLeft ChevronsRight Circle CircleDashed CircleDot Columns3 CornerDownLeft Ellipsis GripVertical Loader2 LoaderCircle Menu Minus MoreHorizontal Plus X'.split(' ')
const exp = (estilo, n) => {
  const f = `${base}/${estilo}/${n}.mjs`
  if (!fs.existsSync(f)) return null
  return fs.readFileSync(f, 'utf8').match(/export\{\w+ as (\w+)\}/)[1]
}
const faltam = [], imports = new Map(), linhas = []
const id = n => n.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase())
for (const [nome, solar] of MAPA) {
  if (solar[0] === '*') { linhas.push(`export const ${nome} = ${solar.slice(1) === 'plain' ? 'Aviao' : 'Microfone'}`); continue }
  const l = exp('linear', solar), a = exp('bold-duotone', solar)
  if (!l) { faltam.push(`${nome} → ${solar}`); continue }
  imports.set(solar, [l, a])
  linhas.push(`export const ${nome} = solar(L${id(solar)}, ${a ? 'A' + id(solar) : 'L' + id(solar)})`)
}
if (faltam.length) { console.error('Sem ícone Solar:', faltam); process.exit(1) }
const imps = [...imports].map(([n, [l, a]]) =>
  `import { ${l} as L${id(n)} } from '@solar-icons/react/linear/${n}'` + (a ? `\nimport { ${a} as A${id(n)} } from '@solar-icons/react/bold-duotone/${n}'` : '')).join('\n')
fs.writeFileSync('components/icones/index.tsx', `// Arquivo gerado por scripts/gerar-icones.mjs. Para incluir um ícone, edite o mapa do script e rode de novo.
import { Aviao, Microfone, solar } from './base'
${imps}

export type { LucideIcon, LucideIcon as Icone } from 'lucide-react'
// Setas, X, mais, menos e check continuam do Lucide (regra do DESIGN.md)
export { ${LUCIDE.join(', ')} } from 'lucide-react'

${linhas.join('\n')}
`)
console.log(linhas.length, 'ícones')
