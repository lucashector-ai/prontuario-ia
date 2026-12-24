-- ============================================================================
-- 0036 — Segurança: o navegador não lê nem troca a senha de ninguém
--
-- O acesso por clínica (c360_acesso) escolhe as LINHAS que cada pessoa vê, mas não as colunas.
-- Qualquer conta da clínica alcançava, no cadastro dos médicos da própria clínica, a senha
-- embaralhada, o cargo, o e-mail e a situação do acesso.
--
-- Daqui em diante, pelo navegador:
--   * ler: tudo, menos senha, chaves e códigos de verificação;
--   * alterar: só o que a própria pessoa edita no perfil, no começo e na agenda online;
--   * criar ou excluir cadastro: não (é feito pelo servidor; a própria conta sai por /api/minha-conta).
-- Senha, cargo, e-mail e acesso mudam só pelo servidor, que confere quem pediu.
--
-- Coluna NOVA em medicos que o navegador precise ler entra também na lista abaixo e em
-- lib/medico-colunas.ts. Não altera nenhuma linha. Idempotente.
-- Aplicar só DEPOIS de publicar o código que não usa mais select('*') em medicos.
-- ============================================================================
revoke select, insert, update, delete on public.medicos from anon, authenticated;

grant select (
  id, nome, crm, especialidade, email, ativo, criado_em, onboarding_concluido, clinica_id, cargo, foto_url,
  aceita_teleconsulta, empresa_nome, verificado, telefone, senha_provisoria, cor, cpf, sexo, data_nascimento,
  comissao_tipo, comissao_valor, comissao_base, slug_publico, agenda_publica_ativa, agenda_publica_config,
  unidade_id, clinica, bio, is_atendente, consultorio_id
) on public.medicos to anon, authenticated;

grant update (
  nome, crm, especialidade, telefone, foto_url, clinica, bio, onboarding_concluido,
  slug_publico, agenda_publica_ativa, agenda_publica_config
) on public.medicos to authenticated;

notify pgrst, 'reload schema';

-- Conferência: tem que voltar tudo "false"
select has_column_privilege('authenticated', 'public.medicos', 'senha_hash', 'SELECT') as le_senha,
       has_column_privilege('authenticated', 'public.medicos', 'senha_hash', 'UPDATE') as troca_senha,
       has_column_privilege('authenticated', 'public.medicos', 'cargo', 'UPDATE')      as troca_cargo,
       has_column_privilege('authenticated', 'public.medicos', 'email', 'UPDATE')      as troca_email,
       has_table_privilege('authenticated', 'public.medicos', 'INSERT')                as cria,
       has_table_privilege('authenticated', 'public.medicos', 'DELETE')                as exclui,
       has_table_privilege('anon', 'public.medicos', 'DELETE')                         as exclui_sem_login;
