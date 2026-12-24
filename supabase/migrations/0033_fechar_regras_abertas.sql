-- ============================================================================
-- 0033 — Segurança: remove as regras antigas que deixavam tabelas abertas
--
-- A 0016 criou o acesso por clínica (c360_acesso), mas só apagava as regras com
-- prefixo "c360_". As antigas ("Allow all", "allow_all_*"...), com condição
-- "true" e valendo para qualquer um, continuaram. No Postgres basta UMA regra
-- permitir: com a chave pública do site, sem login, dava para ler, alterar e
-- apagar pacientes, agenda, mensagens e a configuração do WhatsApp.
--
-- Aqui saem só as regras abertas (condição "true") que não são nossas. O acesso
-- de quem está logado segue pelas regras c360_ e o servidor não é afetado.
-- Não altera nem apaga dados. Idempotente.
-- ============================================================================
do $$
declare r record;
begin
  for r in
    select tablename, policyname from pg_policies
    where schemaname = 'public' and policyname not like 'c360\_%'
      and (qual = 'true' or with_check = 'true')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
    raise notice 'Removida: % em %', r.policyname, r.tablename;
  end loop;
end $$;

notify pgrst, 'reload schema';

-- Conferência: tem que voltar vazio
select tablename, policyname, roles, cmd from pg_policies
where schemaname = 'public' and roles && array['public', 'anon']::name[]
  and (qual = 'true' or with_check = 'true');
