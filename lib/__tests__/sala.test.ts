import { describe, expect, it } from 'vitest'
import { ajusteDoVideo, boasVindas, chegouCedo, medicoCurto, tempoCurto, textoConvite, tituloAntesDeAbrir, tituloDaEspera } from '@/components/sala/regras'

describe('Sala de vídeo: textos', () => {
  it('trata o médico pelo título quando ele existe', () => {
    expect([medicoCurto('Dr. Lucas Hahn'), medicoCurto('Dra Helena Duarte'), medicoCurto('Helena Duarte'), medicoCurto('Drauzio Lima'), medicoCurto(null)])
      .toEqual(['o Dr. Lucas', 'a Dra. Helena', 'Helena', 'Drauzio', ''])
  })
  it('recebe o paciente pelo primeiro nome e funciona sem nome nenhum', () => {
    expect(tituloDaEspera('Paulo Vieira', 'Dr. Lucas Hahn')).toBe('Oi, Paulo. O Dr. Lucas já vem.')
    expect(tituloDaEspera(null, null)).toBe('Oi. Já vamos começar.')
  })
  it('só fala do horário quando existe um', () => {
    expect(tituloAntesDeAbrir('Paulo Vieira', '15:20')).toBe('Paulo entra às 15:20')
    expect(tituloAntesDeAbrir('Paulo Vieira', null)).not.toMatch(/às/)
  })
  it('convite não repete o título do médico', () => {
    expect(textoConvite('Dra. Helena Duarte', 'https://x/sala/1')).toMatch(/^Olá! A Dra\. Helena convidou você/)
  })
  it('tempo de sala aberta', () => {
    expect([tempoCurto(20), tempoCurto(200), tempoCurto(3900)]).toEqual(['menos de 1 min', '3 min', '1 h 05'])
  })
})

describe('Sala de vídeo: encaixe do vídeo', () => {
  it('câmera comum enche a tela; em pé numa tela deitada aparece inteira', () => {
    expect(ajusteDoVideo({ w: 640, h: 480 }, { w: 1416, h: 876 })).toBe('cover')
    expect(ajusteDoVideo({ w: 480, h: 640 }, { w: 1416, h: 876 })).toBe('contain')
  })
  it('tela compartilhada nunca é cortada', () => {
    expect(ajusteDoVideo({ w: 1920, h: 1080 }, { w: 1416, h: 876 })).toBe('contain')
  })
})

describe('Totem: chegou cedo demais', () => {
  it('avisa só acima de duas horas', () => {
    expect([chegouCedo('15:20', '12:00'), chegouCedo('15:20', '13:20'), chegouCedo('08:00', '14:00')]).toEqual([true, false, false])
  })
})

describe('TV: boas-vindas', () => {
  it('concorda com o nome da clínica', () => {
    expect([boasVindas('Clínica Bem Viver'), boasVindas('Instituto do Coração'), boasVindas('Dr. Lucas Hahn'), boasVindas(null)])
      .toEqual(['Bem-vindo à Clínica Bem Viver', 'Bem-vindo ao Instituto do Coração', 'Bem-vindo', 'Bem-vindo'])
  })
})
