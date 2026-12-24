/** Chaves do primeiro acesso, compartilhadas entre cadastro, onboarding e tour. */

/** Como a pessoa atende — escolhido no cadastro, o onboarding não pergunta de novo. */
export const CHAVE_PERFIL_CADASTRO = 'c360-perfil-cadastro'
/** Id da conta que acabou de nascer neste navegador: só ela pula o que o cadastro já perguntou. */
export const CHAVE_CONTA_NOVA = 'c360-conta-nova'
/** O que a pessoa quer usar primeiro (ordena as sugestões do tour). */
export const CHAVE_OBJETIVOS = 'c360-objetivos'
/** O onboarding pede o tour em balões na primeira entrada no app. */
export const CHAVE_TOUR_PENDENTE = 'c360-tour-pendente'
