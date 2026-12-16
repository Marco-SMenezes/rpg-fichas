-- Encontros salvos do montador (dentro do combate): os monstros e quantidades, e quem estava presente.
-- Só o mestre da campanha lê e escreve; a mesa nunca vê a lista de monstros.
create table if not exists public.encontros (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas (id) on delete cascade,
  nome text not null constraint encontros_nome_valido check (char_length(btrim(nome)) between 1 and 80),
  criaturas jsonb not null default '[]'
    constraint encontros_criaturas_valida check (jsonb_typeof(criaturas) = 'array' and jsonb_array_length(criaturas) <= 40 and char_length(criaturas::text) <= 600000),
  presentes jsonb not null default '[]'
    constraint encontros_presentes_valido check (jsonb_typeof(presentes) = 'array' and jsonb_array_length(presentes) <= 30),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists encontros_campanha_idx on public.encontros (campanha_id, criado_em);

alter table public.encontros enable row level security;

drop policy if exists "só o mestre" on public.encontros;
create policy "só o mestre" on public.encontros
  for all to authenticated using (privado.eh_mestre(campanha_id)) with check (privado.eh_mestre(campanha_id));

drop policy if exists "só contas aprovadas" on public.encontros;
create policy "só contas aprovadas" on public.encontros as restrictive for all to authenticated
  using (privado.aprovado(auth.uid())) with check (privado.aprovado(auth.uid()));

grant select, insert, update, delete on public.encontros to authenticated;
