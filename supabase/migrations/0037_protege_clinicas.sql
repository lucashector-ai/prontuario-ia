-- ============================================================================
-- 0037 — Segurança: ninguém muda o próprio plano nem apaga a clínica pelo navegador
--
-- O acesso por clínica (c360_acesso) deixava qualquer pessoa da clínica gravar em TODAS as colunas
-- da própria clínica, inclusive o plano, e também criar ou apagar clínicas.
--
-- Daqui em diante, pelo navegador, `clinicas` é só leitura (menos a senha antiga). O cadastro é gravado
-- por /api/minha-clinica, que confere quem administra; o plano, só pelo painel geral.
--
-- Coluna NOVA em clinicas que o navegador precise ler entra também na lista abaixo.
-- Não altera nenhuma linha. Idempotente. Aplicar só DEPOIS de publicar o código que grava pelo servidor.
-- ============================================================================
revoke all on public.clinicas from anon, authenticated;

grant select (
  id, nome, plano_id, ativa, criado_em, logo_url, endereco, telefone, horarios, site, descricao, email,
  tipo, slug_publico, plano, ativo, email_admin, prontuario_compartilhado, organizacao_id, apelido_unidade
) on public.clinicas to authenticated;

notify pgrst, 'reload schema';

-- Conferência: tem que voltar tudo "false"
select has_column_privilege('authenticated', 'public.clinicas', 'plano', 'UPDATE')      as muda_plano,
       has_any_column_privilege('authenticated', 'public.clinicas', 'UPDATE')           as muda_algo,
       has_column_privilege('authenticated', 'public.clinicas', 'senha_hash', 'SELECT') as le_senha,
       has_table_privilege('authenticated', 'public.clinicas', 'INSERT')                as cria,
       has_table_privilege('authenticated', 'public.clinicas', 'DELETE')                as apaga,
       has_any_column_privilege('anon', 'public.clinicas', 'SELECT')                    as le_sem_login;
