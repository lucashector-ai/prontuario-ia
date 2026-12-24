import { log } from '@/lib/logger'
import { NextRequest, NextResponse } from 'next/server'
import { foraDoEscopo } from '@/lib/escopo'
import { contextoDaRequisicao, podeEmitir, proibido } from '@/lib/acesso'
import { dataMemed } from '@/lib/memed/modulo'
import { supabase } from '@/lib/supabase'

const MEMED_API_URL = process.env.MEMED_API_URL || 'https://integrations.api.memed.com.br/v1'
const MEMED_API_KEY = process.env.MEMED_API_KEY || ''
const MEMED_SECRET_KEY = process.env.MEMED_SECRET_KEY || ''

// Cidade SP (id 5213) e especialidade Generalista (id 59) só para a homologação
const CIDADE_HOMOLOG = 5213
const ESPECIALIDADE_HOMOLOG = 59

const eHomolog = MEMED_API_URL.includes('integrations.api.memed.com.br/v1') &&
                 MEMED_API_KEY === 'iJGiB4kjDGOLeDFPWMG3no9VnN7Abpqe3w1jEFm6olkhkZD6oSfSmYCm'

const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')

// Limpa CPF (memed quer só numeros)
function limparCpf(cpf: string | null | undefined): string {
  return (cpf || '').replace(/\D/g, '')
}

// Quebra nome em primeiro + sobrenome
function splitNome(nomeCompleto: string): { nome: string; sobrenome: string } {
  const partes = (nomeCompleto || '').trim().replace(/^dr\(?a?\)?\.?\s+/i, '').split(/\s+/)
  return { nome: partes[0] || '', sobrenome: partes.slice(1).join(' ') }
}

/** Número e estado do CRM. Aceita "12345/SP", "12345-SP" e "CRM/SP 12345". */
function lerCrm(crm: unknown): { numero: string; uf: string | undefined } {
  const t = String(crm || '')
  return { numero: t.replace(/\D/g, ''), uf: UFS.find(uf => new RegExp(`(^|[^a-z])${uf}([^a-z]|$)`, 'i').test(t)) }
}

/**
 * Um cadastro que já existia na Memed com outro id só serve se for da mesma pessoa. O CPF do perfil é
 * digitado: sem esta conferência, o CPF de um colega abriria a receita no nome dele.
 */
function mesmaPessoa(naMemed: any, medico: { crm?: string | null; email?: string | null }): boolean {
  const { numero, uf } = lerCrm(medico.crm), n = (s: unknown) => String(s || '').replace(/\D/g, '').replace(/^0+/, '')
  const email = (s: unknown) => String(s || '').trim().toLowerCase()
  return !!numero && !!uf && n(naMemed?.crm) === n(numero) && String(naMemed?.uf || '').toUpperCase() === uf
    && !!email(medico.email) && email(naMemed?.email) === email(medico.email)
}
const OUTRO_CADASTRO = 'Já existe um cadastro na Memed com este CPF, e o CRM ou o email não batem com os seus. Confira em Meu perfil. Se estiver certo, fale com o suporte.'

const incompleto = (error: string) => NextResponse.json({ error }, { status: 400 })

/**
 * POST /api/memed/prescritor
 * Body: { medico_id }
 * 
 * Fluxo:
 * 1. Pede à Memed o token atual do médico (o token muda: a Memed manda buscar antes de cada atendimento)
 * 2. Se a Memed não responder, usa o último token guardado em memed_tokens (até 6h)
 * 3. Se o médico ainda não existe lá, cadastra com os dados do perfil (nada é inventado: o que falta é pedido)
 * 4. Salva o token em memed_tokens e retorna { token, status }
 */
export async function POST(req: NextRequest) {
  const negado = await foraDoEscopo(req)
  if (negado) return negado
  try {
    const { medico_id } = await req.json()
    if (!medico_id) {
      return NextResponse.json({ error: 'medico_id required' }, { status: 400 })
    }
    // Quem tem o token receita no nome do médico: só ele mesmo ou a conta dona da clínica, nunca um colega
    const ctx = await contextoDaRequisicao(req)
    if (!ctx || !(await podeEmitir(ctx, medico_id))) return proibido('Só o próprio médico pode abrir a receita Memed no nome dele.')

    if (!MEMED_API_KEY || !MEMED_SECRET_KEY) {
      log.error('[memed/prescritor] Memed nao configurada: faltam MEMED_API_KEY e MEMED_SECRET_KEY')
      return NextResponse.json({
        error: 'A receita Memed ainda não está ativa nesta conta. Fale com o suporte para liberar.'
      }, { status: 501 })
    }

    // 1. Busca dados do medico no DB
    const { data: medico, error: errMed } = await supabase
      .from('medicos')
      .select('id, nome, email, crm, cpf, sexo, data_nascimento, especialidade')
      .eq('id', medico_id)
      .single()

    if (errMed || !medico) {
      return NextResponse.json({ error: 'Não encontramos o seu cadastro de médico. Saia e entre de novo; se continuar, fale com o suporte.' }, { status: 404 })
    }

    // 2. Verifica cache
    const { data: cache } = await supabase
      .from('memed_tokens')
      .select('memed_token, external_id, status, atualizado_em')
      .eq('medico_id', medico_id)
      .maybeSingle()

    const cacheValido = cache && cache.atualizado_em &&
      (Date.now() - new Date(cache.atualizado_em).getTime()) < 6 * 60 * 60 * 1000  // 6h

    const externalId = String(medico_id).slice(0, 32)
    const chaves = `api-key=${MEMED_API_KEY}&secret-key=${MEMED_SECRET_KEY}`
    const guardar = (memed_token: string, external_id: string, status: string | null) => supabase.from('memed_tokens').upsert({
      medico_id, memed_token, external_id, status, atualizado_em: new Date().toISOString(),
    }, { onConflict: 'medico_id' })

    const idNaMemed = cache?.external_id || externalId
    let semResposta = false
    try {
      const r = await fetch(`${MEMED_API_URL}/sinapse-prescricao/usuarios/${encodeURIComponent(idNaMemed)}?${chaves}`, { headers: { 'Accept': 'application/vnd.api+json' }, cache: 'no-store' })
      const a = r.ok ? (await r.json())?.data?.attributes : null
      if (a?.token && idNaMemed !== externalId && !mesmaPessoa(a, medico)) return NextResponse.json({ error: OUTRO_CADASTRO }, { status: 409 })
      if (a?.token) {
        if (/^inativo$/i.test(a.status || '')) return incompleto('Seu cadastro na Memed está inativo e não pode receitar. Fale com o suporte da Memed.')
        await guardar(a.token, idNaMemed, a.status || null)
        return NextResponse.json({ token: a.token, status: a.status, from_cache: false })
      }
      semResposta = r.status !== 404
    } catch { semResposta = true }
    if (semResposta && cacheValido && cache.memed_token) return NextResponse.json({ token: cache.memed_token, status: cache.status, from_cache: true })

    // 3. Valida campos obrigatorios pro Memed
    const cpfLimpo = limparCpf(medico.cpf)
    if (!cpfLimpo || cpfLimpo.length !== 11) {
      return NextResponse.json({
        error: 'Seu CPF está faltando ou incompleto. Atualize em Meu perfil antes de usar a receita Memed.'
      }, { status: 400 })
    }
    if (!medico.crm) {
      return NextResponse.json({
        error: 'Seu CRM não está cadastrado. Atualize em Meu perfil antes de usar a receita Memed.'
      }, { status: 400 })
    }

    // 4. Monta payload pra Memed
    const { nome, sobrenome } = splitNome(medico.nome)
    if (!nome || !sobrenome) return incompleto('Seu nome está sem o sobrenome. Atualize em Meu perfil antes de usar a receita Memed.')
    const { numero: crmNumero, uf: crmUf } = lerCrm(medico.crm)
    if (!crmNumero || !crmUf) return incompleto('Seu CRM está sem o número ou o estado. Escreva como 12345-SP em Meu perfil antes de usar a receita Memed.')
    const nascimento = dataMemed(medico.data_nascimento)
    if (!nascimento) return incompleto('Sua data de nascimento está faltando. Atualize em Meu perfil antes de usar a receita Memed.')
    const sexo = String(medico.sexo || '').trim()[0]?.toUpperCase()

    const payload: any = {
      data: {
        type: 'usuarios',
        attributes: {
          external_id: externalId,
          nome,
          sobrenome,
          data_nascimento: nascimento,
          cpf: cpfLimpo,
          board: { board_code: 'CRM', board_number: crmNumero, board_state: crmUf },
          ...(sexo === 'F' || sexo === 'M' ? { sexo } : {}),
          email: medico.email,
        },
        // Só na homologação. Em produção vai sem: mandar "Generalista, São Paulo" para todos seria falso
        ...(eHomolog ? { relationships: {
          especialidade: { data: { type: 'especialidades', id: ESPECIALIDADE_HOMOLOG } },
          cidade: { data: { type: 'cidades', id: CIDADE_HOMOLOG } },
        } } : {}),
      },
    }

    // 5. Chama Memed
    let idUsado = externalId
    const url = `${MEMED_API_URL}/sinapse-prescricao/usuarios?api-key=${MEMED_API_KEY}&secret-key=${MEMED_SECRET_KEY}`
    let res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/vnd.api+json',
      },
      body: JSON.stringify(payload),
    })
    const respText = await res.text()
    let memedData: any
    try {
      memedData = JSON.parse(respText)
    } catch {
      log.error('[memed/prescritor] Memed retornou nao-JSON. Status:', res.status, 'Body:', respText.slice(0, 500))
      return NextResponse.json({
        // detalhes técnicos só no log do servidor (nunca pedaços da chave para o navegador)
        error: 'Não foi possível abrir a receita Memed agora. Tente de novo em instantes. Se continuar, fale com o suporte.',
      }, { status: 502 })
    }

    // Se erro indica conflito de CPF, tenta recuperar usando o external_id antigo
    // que a Memed retorna na propria mensagem de erro
    if (!res.ok) {
      const errorDetail = memedData?.errors?.[0]?.detail || memedData?.message || JSON.stringify(memedData)
      const errorLower = String(errorDetail).toLowerCase()

      // Caso CPF inválido (separadamente de conflito)
      if (errorLower.includes('precisa ser um cpf válido') || errorLower.includes('cpf invalido')) {
        log.error('[memed/prescritor] CPF rejeitado pela Memed:', errorDetail)
        return NextResponse.json({
          error: 'A Memed não aceitou o CPF do seu cadastro. Confira o CPF em Meu perfil e tente de novo.'
        }, { status: 400 })
      }

      const conflito = errorLower.includes('cadastrado') || errorLower.includes('cpf')

      if (conflito) {
        // Memed retorna o external_id antigo na mensagem: "Id externo (XXXX-XXXX-...)"
        const matchExtId = String(errorDetail).match(/\(([a-f0-9-]{8,})\)/i)
        const externalIdAntigo = matchExtId?.[1]

        // Estratégia 1: GET pelo external_id antigo (que a Memed mencionou)
        let getRes: Response | null = null
        if (externalIdAntigo) {
          idUsado = externalIdAntigo
          getRes = await fetch(`${MEMED_API_URL}/sinapse-prescricao/usuarios/${externalIdAntigo}?api-key=${MEMED_API_KEY}&secret-key=${MEMED_SECRET_KEY}`, {
            headers: { 'Accept': 'application/vnd.api+json' }
          })
        }

        // Estratégia 2: GET pelo nosso external_id (caso retentar)
        if (!getRes || !getRes.ok) {
          idUsado = externalId
          getRes = await fetch(`${MEMED_API_URL}/sinapse-prescricao/usuarios/${externalId}?api-key=${MEMED_API_KEY}&secret-key=${MEMED_SECRET_KEY}`, {
            headers: { 'Accept': 'application/vnd.api+json' }
          })
        }

        if (getRes.ok) {
          memedData = await getRes.json()
          if (!memedData?.data?.attributes?.token) {
            log.error('[memed/prescritor] Memed retornou dados mas sem token. external_id usado:', externalIdAntigo || externalId, 'Resposta:', JSON.stringify(memedData).slice(0, 300))
            return NextResponse.json({
              error: 'Não foi possível abrir a receita Memed agora. Tente de novo em instantes. Se continuar, fale com o suporte.'
            }, { status: 500 })
          }
        } else {
          const recoveryText = await getRes.text()
          log.error('[memed/prescritor] falha ao recuperar GET:', recoveryText.slice(0, 300))
          log.error('[memed/prescritor] conflito ao cadastrar e nao foi possivel recuperar. Erro original:', errorDetail)
          return NextResponse.json({
            error: 'Não foi possível abrir a receita Memed agora. Tente de novo em instantes. Se continuar, fale com o suporte.'
          }, { status: 500 })
        }
      } else {
        log.error('[memed/prescritor] erro Memed (nao-conflito):', JSON.stringify(memedData).slice(0, 500))
        return NextResponse.json({
          error: 'Não foi possível abrir a receita Memed agora. Tente de novo em instantes. Se continuar, fale com o suporte.'
        }, { status: 500 })
      }
    }

    if (idUsado !== externalId && !mesmaPessoa(memedData?.data?.attributes, medico)) {
      log.warn('[memed/prescritor] CPF já usado por outro cadastro, token recusado')
      return NextResponse.json({ error: OUTRO_CADASTRO }, { status: 409 })
    }

    const token = memedData?.data?.attributes?.token
    const status = memedData?.data?.attributes?.status

    if (!token) {
      log.error('[memed/prescritor] Memed nao retornou token. Resposta:', JSON.stringify(memedData).slice(0, 300))
      return NextResponse.json({
        error: 'Não foi possível abrir a receita Memed agora. Tente de novo em instantes. Se continuar, fale com o suporte.'
      }, { status: 500 })
    }

    // 6. Guarda com o id que a Memed conhece (na recuperação pode ser um cadastro antigo)
    await guardar(token, idUsado, status || null)

    return NextResponse.json({ token, status, from_cache: false })
  } catch (e: any) {
    log.error('[memed/prescritor] exception:', e)
    return NextResponse.json({ error: 'Não foi possível abrir a receita Memed agora. Tente de novo em instantes. Se continuar, fale com o suporte.' }, { status: 500 })
  }
}
