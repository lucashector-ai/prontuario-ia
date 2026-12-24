import { log } from '@/lib/logger'
import { NextRequest, NextResponse } from 'next/server'
import { foraDoEscopo } from '@/lib/escopo'
import { contextoDaRequisicao, proibido } from '@/lib/acesso'
import { supabase } from '@/lib/supabase'

const MEMED_API_URL = process.env.MEMED_API_URL || 'https://integrations.api.memed.com.br/v1'
const MEMED_API_KEY = process.env.MEMED_API_KEY || ''
const MEMED_SECRET_KEY = process.env.MEMED_SECRET_KEY || ''

// Em homologacao, forcamos cidade SP (id 5213) e especialidade Generalista (id 59)
// Em producao deveremos usar a cidade/especialidade real do medico
const CIDADE_HOMOLOG = 5213
const ESPECIALIDADE_HOMOLOG = 59

const eHomolog = MEMED_API_URL.includes('integrations.api.memed.com.br/v1') &&
                 MEMED_API_KEY === 'iJGiB4kjDGOLeDFPWMG3no9VnN7Abpqe3w1jEFm6olkhkZD6oSfSmYCm'

// Limpa CPF (memed quer só numeros)
function limparCpf(cpf: string | null | undefined): string {
  return (cpf || '').replace(/\D/g, '')
}

// Quebra nome em primeiro + sobrenome
function splitNome(nomeCompleto: string): { nome: string; sobrenome: string } {
  const partes = (nomeCompleto || '').trim().split(/\s+/)
  if (partes.length === 1) return { nome: partes[0] || 'Medico', sobrenome: 'Teste' }
  return { nome: partes[0], sobrenome: partes.slice(1).join(' ') }
}

// Valida data de nascimento (DD/MM/YYYY) — Memed exige
function dataParaMemed(iso: string | null | undefined): string {
  if (!iso) return '01/01/1985'
  try {
    const d = new Date(iso)
    const dd = String(d.getDate()).padStart(2, '0')
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const yyyy = d.getFullYear()
    return `${dd}/${mm}/${yyyy}`
  } catch {
    return '01/01/1985'
  }
}

/**
 * POST /api/memed/prescritor
 * Body: { medico_id }
 * 
 * Fluxo:
 * 1. Verifica cache em memed_tokens (atualizado nas ultimas 6h)
 * 2. Se cache valido, retorna token
 * 3. Senao, busca medico no DB, tenta cadastrar/atualizar no Memed via /sinapse-prescricao/usuarios
 * 4. Salva token retornado em memed_tokens
 * 5. Retorna { token, status }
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
    if (!ctx || (ctx.tipo !== 'clinica' && ctx.medico_id !== medico_id) || ctx.tipo === 'atendente') return proibido('Só o próprio médico pode abrir a receita Memed no nome dele.')

    if (!MEMED_API_KEY || !MEMED_SECRET_KEY) {
      log.error('[memed/prescritor] Memed nao configurada: faltam MEMED_API_KEY e MEMED_SECRET_KEY')
      return NextResponse.json({
        error: 'A receita Memed ainda não está ativa nesta conta. Fale com o suporte para liberar.'
      }, { status: 501 })
    }

    // 1. Verifica cache
    const { data: cache } = await supabase
      .from('memed_tokens')
      .select('memed_token, external_id, status, atualizado_em')
      .eq('medico_id', medico_id)
      .maybeSingle()

    const cacheValido = cache && cache.atualizado_em &&
      (Date.now() - new Date(cache.atualizado_em).getTime()) < 6 * 60 * 60 * 1000  // 6h

    if (cacheValido && cache.memed_token) {
      return NextResponse.json({
        token: cache.memed_token,
        status: cache.status,
        from_cache: true,
      })
    }

    // 2. Busca dados do medico no DB
    const { data: medico, error: errMed } = await supabase
      .from('medicos')
      .select('id, nome, email, crm, cpf, sexo, data_nascimento, especialidade')
      .eq('id', medico_id)
      .single()

    if (errMed || !medico) {
      return NextResponse.json({ error: 'Não encontramos o seu cadastro de médico. Saia e entre de novo; se continuar, fale com o suporte.' }, { status: 404 })
    }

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
    const externalId = String(medico.id).slice(0, 32)
    // CRM costuma vir em formato "12345/SP" — extraimos numero e UF
    const crmMatch = String(medico.crm).match(/(\d+)[^A-Z]*([A-Z]{2})?/i)
    const crmNumero = crmMatch?.[1] || String(medico.crm).replace(/\D/g, '')
    const crmUf = crmMatch?.[2]?.toUpperCase() || 'SP'

    const payload: any = {
      data: {
        type: 'usuarios',
        attributes: {
          external_id: externalId,
          nome,
          sobrenome,
          data_nascimento: dataParaMemed(medico.data_nascimento),
          cpf: cpfLimpo,
          uf: crmUf,
          sexo: (medico.sexo || 'M').slice(0, 1).toUpperCase(),
          crm: crmNumero,
          email: medico.email,
        },
        relationships: {
          especialidade: { data: { id: eHomolog ? ESPECIALIDADE_HOMOLOG : ESPECIALIDADE_HOMOLOG } },
          cidade:        { data: { id: eHomolog ? CIDADE_HOMOLOG       : CIDADE_HOMOLOG } },
        },
      },
    }

    // 5. Chama Memed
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
          getRes = await fetch(`${MEMED_API_URL}/sinapse-prescricao/usuarios/${externalIdAntigo}?api-key=${MEMED_API_KEY}&secret-key=${MEMED_SECRET_KEY}`, {
            headers: { 'Accept': 'application/vnd.api+json' }
          })
        }

        // Estratégia 2: GET pelo nosso external_id (caso retentar)
        if (!getRes || !getRes.ok) {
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

    const token = memedData?.data?.attributes?.token
    const status = memedData?.data?.attributes?.status

    if (!token) {
      log.error('[memed/prescritor] Memed nao retornou token. Resposta:', JSON.stringify(memedData).slice(0, 300))
      return NextResponse.json({
        error: 'Não foi possível abrir a receita Memed agora. Tente de novo em instantes. Se continuar, fale com o suporte.'
      }, { status: 500 })
    }

    // 6. Salva no cache (upsert)
    await supabase.from('memed_tokens').upsert({
      medico_id,
      memed_token: token,
      external_id: externalId,
      status: status || null,
      atualizado_em: new Date().toISOString(),
    }, { onConflict: 'medico_id' })

    return NextResponse.json({ token, status, from_cache: false })
  } catch (e: any) {
    log.error('[memed/prescritor] exception:', e)
    return NextResponse.json({ error: 'Não foi possível abrir a receita Memed agora. Tente de novo em instantes. Se continuar, fale com o suporte.' }, { status: 500 })
  }
}
