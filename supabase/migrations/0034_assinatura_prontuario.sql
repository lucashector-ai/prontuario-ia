-- 0034 — Prontuário: rascunho até o profissional revisar e assinar
-- assinatura: null = registro anterior a esta regra (segue como estava);
--             'rascunho' = texto salvo, ainda não revisado; 'assinado' = revisado e finalizado.
-- Só acrescenta colunas. Nenhuma linha existente é alterada. Idempotente.
alter table public.consultas add column if not exists assinatura text;
alter table public.consultas add column if not exists assinado_em timestamptz;
alter table public.consultas add column if not exists assinado_por uuid;
do $$ begin
  alter table public.consultas add constraint consultas_assinatura_chk check (assinatura is null or assinatura in ('rascunho', 'assinado'));
exception when duplicate_object then null; end $$;
create index if not exists consultas_rascunho_idx on public.consultas (medico_id) where assinatura = 'rascunho';
notify pgrst, 'reload schema';
