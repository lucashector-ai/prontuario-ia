/** Evento .ics da consulta, para o paciente guardar no calendário do celular. */
const texto = (v: string) => v.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')
const utc = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

export function gerarConvite({ inicio, duracaoMin, titulo, descricao, agora = new Date() }: {
  inicio: Date; duracaoMin: number; titulo: string; descricao?: string; agora?: Date
}): string {
  const fim = new Date(inicio.getTime() + duracaoMin * 60000)
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Clinical 360//Agenda online//PT-BR', 'BEGIN:VEVENT',
    `UID:${utc(inicio)}-${Math.random().toString(36).slice(2, 10)}@clinical360`,
    `DTSTAMP:${utc(agora)}`, `DTSTART:${utc(inicio)}`, `DTEND:${utc(fim)}`,
    `SUMMARY:${texto(titulo)}`, ...(descricao ? [`DESCRIPTION:${texto(descricao)}`] : []),
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n')
}

/** Data local no formato AAAA-MM-DD (toISOString viraria o dia às 21h no Brasil). */
export function dataLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Separa os horários em manhã, tarde e noite; períodos vazios não aparecem. */
export function porPeriodo(slots: string[]): { nome: string; horarios: string[] }[] {
  return [
    { nome: 'Manhã', horarios: slots.filter(h => h < '12:00') },
    { nome: 'Tarde', horarios: slots.filter(h => h >= '12:00' && h < '18:00') },
    { nome: 'Noite', horarios: slots.filter(h => h >= '18:00') },
  ].filter(p => p.horarios.length > 0)
}
