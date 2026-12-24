-- ============================================================================
-- 0038 — Senha, TV, totem, triagem e aviso de chamada viram opcionais, e três portas fechadas
--
-- 1) Toda clínica nova começa só com "o paciente chegou → o médico chama". Senha, TV da sala de espera,
--    totem, triagem e aviso de chamada pelo WhatsApp ligam em Configurações, Clínica, Recepção.
--    Quem já tem sala de espera cadastrada continua com tudo o que usa hoje.
-- 2) `profissionais_extras`: profissionais comprados além do limite do plano (só o painel geral muda).
-- 3) Pelo navegador: planos e formas de pagamento viram só leitura, e cada médico altera só o próprio
--    cadastro (a agenda online de outra pessoa é gravada por /api/agenda-publica/config).
--
-- Idempotente: rodar de novo não religa o que a clínica desligou.
-- ============================================================================
do $$
declare
  primeira boolean := not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'clinicas' and column_name = 'usa_senha');
begin
  alter table public.clinicas
    add column if not exists usa_senha              boolean not null default false,
    add column if not exists usa_tv                 boolean not null default false,
    add column if not exists usa_totem              boolean not null default false,
    add column if not exists usa_triagem            boolean not null default false,
    add column if not exists avisa_chamada_whatsapp boolean not null default false,
    add column if not exists profissionais_extras   integer not null default 0;

  if primeira then
    update public.clinicas c
       set usa_senha = true, usa_tv = true,
           usa_totem = s.totem, usa_triagem = s.triagem, avisa_chamada_whatsapp = s.avisa
      from (select clinica_id,
                   bool_or(coalesce(totem_ativo, false))     as totem,
                   bool_or(coalesce(usa_triagem, false))     as triagem,
                   bool_or(coalesce(avisar_whatsapp, true))  as avisa
              from public.setores where ativo group by clinica_id) s
     where s.clinica_id = c.id;
  end if;
end $$;

-- Planos e formas de pagamento: o navegador só lê
revoke insert, update, delete on public.planos, public.formas_pagamento from anon, authenticated;

-- Médicos: o navegador enxerga a clínica, mas altera só a própria linha
drop policy if exists c360_so_a_propria_linha on public.medicos;
create policy c360_so_a_propria_linha on public.medicos as restrictive for update to authenticated
  using (id = c360_medico()) with check (id = c360_medico());

notify pgrst, 'reload schema';

-- Conferência: os quatro primeiros têm que voltar "false" e o último "1"
select has_table_privilege('authenticated', 'public.planos', 'UPDATE')           as muda_planos,
       has_table_privilege('authenticated', 'public.formas_pagamento', 'UPDATE') as muda_formas,
       has_any_column_privilege('authenticated', 'public.clinicas', 'UPDATE')    as muda_clinica,
       has_column_privilege('authenticated', 'public.clinicas', 'usa_tv', 'SELECT') as le_pecas,
       (select count(*) from pg_policies where tablename = 'medicos' and policyname = 'c360_so_a_propria_linha') as regra_medicos;
