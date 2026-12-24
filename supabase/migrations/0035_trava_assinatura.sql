-- 0035 — Prontuário assinado não muda mais, nem por fora da API
-- Hoje a regra vale na API (/api/consultas/[id]). Este gatilho repete a regra no banco:
--   * texto e assinatura de consulta assinada não podem ser alterados;
--   * só o servidor (service_role) marca uma consulta como assinada.
-- Compartilhar o prontuário e marcar a pesquisa de satisfação continuam permitidos.
-- Excluir o paciente ou o profissional também: o vínculo pode ficar vazio, nunca trocar de dono.
-- Não altera nenhuma linha. Exclusão não muda (LGPD). Idempotente.
create or replace function public.c360_trava_assinatura() returns trigger
language plpgsql set search_path = public as $$
declare
  servidor boolean := coalesce(auth.role(), 'service_role') = 'service_role';
  -- O vínculo só fica vazio pelo servidor ou pela própria exclusão (o banco chama este gatilho de dentro dela)
  exclusao boolean := servidor or pg_trigger_depth() > 1;
  livres constant text[] := array['compartilhada', 'nps_enviado', 'paciente_id', 'medico_id'];
begin
  if tg_op = 'INSERT' then
    if not servidor and new.assinatura = 'assinado' then
      raise exception 'A assinatura do prontuário é feita pelo sistema.' using errcode = '42501';
    end if;
    return new;
  end if;
  if not servidor and (new.assinatura, new.assinado_em, new.assinado_por) is distinct from (old.assinatura, old.assinado_em, old.assinado_por) then
    raise exception 'A assinatura do prontuário é feita pelo sistema.' using errcode = '42501';
  end if;
  if old.assinatura = 'assinado' and (
    (to_jsonb(new) - livres) is distinct from (to_jsonb(old) - livres)
    or (new.paciente_id is distinct from old.paciente_id and (new.paciente_id is not null or not exclusao))
    or (new.medico_id is distinct from old.medico_id and (new.medico_id is not null or not exclusao))
  ) then
    raise exception 'Este prontuário já foi assinado e não pode mais ser alterado.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists c360_trava_assinatura on public.consultas;
create trigger c360_trava_assinatura before insert or update on public.consultas
  for each row execute function public.c360_trava_assinatura();
