/**
 * Colunas de `medicos` que o navegador pode ler. A senha e os códigos de verificação ficam de fora:
 * o banco recusa select('*') nesta tabela (migration 0036), então use sempre esta lista ou uma menor.
 */
export const COLUNAS_MEDICO = 'id, nome, crm, especialidade, email, telefone, cpf, sexo, data_nascimento, foto_url, clinica, bio, clinica_id, unidade_id, consultorio_id, cargo, ativo, criado_em, cor, aceita_teleconsulta, onboarding_concluido, slug_publico, agenda_publica_ativa, agenda_publica_config'
