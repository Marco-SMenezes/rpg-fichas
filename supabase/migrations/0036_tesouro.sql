-- Tomo · Tesouro e butim (D&D 5e).
-- O mestre monta o butim da campanha (`butim_da_campanha`, só ele lê e escreve) e entrega moedas e itens às fichas
-- vinculadas por recados (`entregas_de_tesouro`), como os de XP (0025): o aparelho do dono aplica na ficha, salva e só
-- então confirma (`confirmar_entrega_de_tesouro`). O mestre nunca escreve na ficha de outra pessoa.
-- Pode rodar mais de uma vez.

-- Cinco tipos de moeda, cada um um inteiro entre 0 e 100.000.000.
create or replace function privado.moedas_validas(m jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(m) = 'object'
     and (select count(*) from jsonb_object_keys(m)) = 5
     and coalesce((
       select bool_and(
         m ? t and jsonb_typeof(m -> t) = 'number' and (m ->> t) ~ '^\d{1,9}$' and (m ->> t)::bigint <= 100000000
       ) from unnest(array['pc', 'pp', 'pe', 'po', 'pl']) as t
     ), false)
$$;

-- Butim: uma linha por campanha.
create table if not exists public.butim_da_campanha (
  campanha_id uuid primary key references public.campanhas (id) on delete cascade,
  dados jsonb not null default '{}'::jsonb check (jsonb_typeof(dados) = 'object' and octet_length(dados::text) <= 200000),
  atualizado_em timestamptz not null default now()
);
alter table public.butim_da_campanha enable row level security;
revoke all on public.butim_da_campanha from anon;
grant select, insert, update, delete on public.butim_da_campanha to authenticated;
drop policy if exists "mestre cuida do butim" on public.butim_da_campanha;
create policy "mestre cuida do butim" on public.butim_da_campanha
  for all to authenticated
  using (privado.eh_mestre(campanha_id)) with check (privado.eh_mestre(campanha_id));
drop policy if exists "só contas aprovadas" on public.butim_da_campanha;
create policy "só contas aprovadas" on public.butim_da_campanha as restrictive for all to authenticated
  using (privado.aprovado(auth.uid())) with check (privado.aprovado(auth.uid()));

-- Entregas: presas à campanha e ao membro; não somem ao esvaziar o butim.
create table if not exists public.entregas_de_tesouro (
  id bigint generated always as identity primary key,
  campanha_id uuid not null references public.campanhas (id) on delete cascade,
  usuario uuid not null,
  personagem_id text not null,
  moedas jsonb not null,
  itens jsonb not null default '[]'::jsonb,
  aplicado boolean not null default false,
  criado_em timestamptz not null default now(),
  constraint entregas_de_tesouro_moedas check (privado.moedas_validas(moedas)),
  constraint entregas_de_tesouro_itens check (jsonb_typeof(itens) = 'array' and jsonb_array_length(itens) <= 50 and octet_length(itens::text) <= 100000)
);
create index if not exists entregas_de_tesouro_pendentes_idx on public.entregas_de_tesouro (usuario) where not aplicado;
create index if not exists entregas_de_tesouro_campanha_idx on public.entregas_de_tesouro (campanha_id);

-- Campanha de D&D 5e e o membro está com essa ficha vinculada? (security definer: as tabelas têm RLS próprio.)
create or replace function privado.entrega_de_tesouro_vale(c uuid, u uuid, p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.campanhas where id = c and sistema = 'dnd5e')
     and exists (select 1 from public.membros where campanha_id = c and usuario = u and personagem_id = p)
$$;
revoke execute on function privado.entrega_de_tesouro_vale(uuid, uuid, text) from public, anon;
grant execute on function privado.entrega_de_tesouro_vale(uuid, uuid, text) to authenticated;

alter table public.entregas_de_tesouro enable row level security;
revoke all on public.entregas_de_tesouro from anon;
grant select, insert on public.entregas_de_tesouro to authenticated;
drop policy if exists "mestre entrega tesouro" on public.entregas_de_tesouro;
create policy "mestre entrega tesouro" on public.entregas_de_tesouro
  for insert to authenticated
  with check (privado.eh_mestre(campanha_id) and not aplicado and privado.entrega_de_tesouro_vale(campanha_id, usuario, personagem_id));
drop policy if exists "mestre e dono veem entregas" on public.entregas_de_tesouro;
create policy "mestre e dono veem entregas" on public.entregas_de_tesouro
  for select to authenticated
  using (privado.eh_mestre(campanha_id) or usuario = auth.uid());
drop policy if exists "só contas aprovadas" on public.entregas_de_tesouro;
create policy "só contas aprovadas" on public.entregas_de_tesouro as restrictive for all to authenticated
  using (privado.aprovado(auth.uid())) with check (privado.aprovado(auth.uid()));

-- A dona confirma depois de salvar na ficha. Confirmar de novo (ou a entrega de outra pessoa) não faz nada.
create or replace function public.confirmar_entrega_de_tesouro(a bigint)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.entregas_de_tesouro n set aplicado = true
  where n.id = a and n.usuario = auth.uid() and privado.aprovado(auth.uid())
    and exists (select 1 from public.membros m where m.campanha_id = n.campanha_id and m.usuario = auth.uid());
end;
$$;
revoke execute on function public.confirmar_entrega_de_tesouro(bigint) from public, anon;
grant execute on function public.confirmar_entrega_de_tesouro(bigint) to authenticated;

-- Tempo real (respeita o RLS acima).
do $$
begin
  alter publication supabase_realtime add table public.entregas_de_tesouro;
exception when duplicate_object then null; when undefined_object then null;
end $$;
