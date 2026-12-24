-- Tomo · mapas de batalha. O mapa inteiro é só do mestre. A mesa recebe, por combate, uma vista já filtrada
-- (o que está escondido não sai do aparelho do mestre) e as posições das fichas que estão em casa revelada.
-- Pode rodar mais de uma vez.

create table if not exists public.mapas (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas (id) on delete cascade,
  nome text not null constraint mapas_nome_valido check (char_length(btrim(nome)) between 1 and 80),
  dados jsonb not null default '{}'
    constraint mapas_dados_validos check (jsonb_typeof(dados) = 'object' and char_length(dados::text) <= 100000),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists mapas_campanha_idx on public.mapas (campanha_id, criado_em);

create table if not exists public.mapas_na_mesa (
  combate_id uuid primary key references public.combates (id) on delete cascade,
  mapa_id uuid not null references public.mapas (id) on delete cascade,
  dados jsonb not null
    constraint mapas_na_mesa_dados_validos check (jsonb_typeof(dados) = 'object' and char_length(dados::text) <= 100000)
);
create index if not exists mapas_na_mesa_mapa_idx on public.mapas_na_mesa (mapa_id);

create table if not exists public.posicoes_no_mapa (
  participante_id uuid primary key references public.participantes (id) on delete cascade,
  combate_id uuid not null references public.combates (id) on delete cascade,
  x int not null check (x between 0 and 39),
  y int not null check (y between 0 and 39)
);
create index if not exists posicoes_no_mapa_combate_idx on public.posicoes_no_mapa (combate_id);

-- A casa está revelada na vista que a mesa recebeu?
create or replace function privado.casa_revelada(cb uuid, cx int, cy int) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.mapas_na_mesa m
    where m.combate_id = cb
      and cx >= 0 and cy >= 0 and cx < (m.dados ->> 'largura')::int and cy < (m.dados ->> 'altura')::int
      and substr(m.dados ->> 'chao', cy * (m.dados ->> 'largura')::int + cx + 1, 1) in ('p', 'a')
  )
$$;

-- O participante é a ficha de quem chama, neste combate.
create or replace function privado.minha_ficha_no_combate(p uuid, cb uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.participantes where id = p and combate_id = cb and tipo = 'jogador' and usuario = auth.uid())
$$;

revoke execute on function privado.casa_revelada(uuid, int, int), privado.minha_ficha_no_combate(uuid, uuid) from public, anon;
grant execute on function privado.casa_revelada(uuid, int, int), privado.minha_ficha_no_combate(uuid, uuid) to authenticated;

alter table public.mapas enable row level security;
drop policy if exists "só o mestre" on public.mapas;
create policy "só o mestre" on public.mapas
  for all to authenticated using (privado.eh_mestre(campanha_id)) with check (privado.eh_mestre(campanha_id));

alter table public.mapas_na_mesa enable row level security;
drop policy if exists "mesa vê o mapa" on public.mapas_na_mesa;
create policy "mesa vê o mapa" on public.mapas_na_mesa
  for select to authenticated using (privado.eh_da_mesa(privado.campanha_do_combate(combate_id)));
drop policy if exists "mestre cuida do mapa na mesa" on public.mapas_na_mesa;
create policy "mestre cuida do mapa na mesa" on public.mapas_na_mesa
  for all to authenticated
  using (privado.eh_mestre(privado.campanha_do_combate(combate_id)))
  with check (
    privado.eh_mestre(privado.campanha_do_combate(combate_id))
    -- O mapa tem de ser da mesma campanha do combate.
    and exists (select 1 from public.mapas m where m.id = mapa_id and m.campanha_id = privado.campanha_do_combate(combate_id))
  );

alter table public.posicoes_no_mapa enable row level security;
drop policy if exists "mestre posiciona" on public.posicoes_no_mapa;
create policy "mestre posiciona" on public.posicoes_no_mapa
  for all to authenticated
  using (privado.eh_mestre(privado.campanha_do_combate(combate_id)))
  with check (
    privado.eh_mestre(privado.campanha_do_combate(combate_id))
    and privado.campanha_do_participante(participante_id) = privado.campanha_do_combate(combate_id)
  );
drop policy if exists "mesa vê posições reveladas" on public.posicoes_no_mapa;
create policy "mesa vê posições reveladas" on public.posicoes_no_mapa
  for select to authenticated using (
    privado.eh_da_mesa(privado.campanha_do_combate(combate_id))
    and (privado.casa_revelada(combate_id, x, y) or privado.minha_ficha_no_combate(participante_id, combate_id))
  );
drop policy if exists "jogador entra no mapa" on public.posicoes_no_mapa;
create policy "jogador entra no mapa" on public.posicoes_no_mapa
  for insert to authenticated
  with check (
    privado.eh_da_mesa(privado.campanha_do_combate(combate_id))
    and privado.minha_ficha_no_combate(participante_id, combate_id) and privado.casa_revelada(combate_id, x, y)
  );
drop policy if exists "jogador anda" on public.posicoes_no_mapa;
create policy "jogador anda" on public.posicoes_no_mapa
  for update to authenticated
  using (privado.eh_da_mesa(privado.campanha_do_combate(combate_id)) and privado.minha_ficha_no_combate(participante_id, combate_id))
  with check (privado.minha_ficha_no_combate(participante_id, combate_id) and privado.casa_revelada(combate_id, x, y));

grant select, insert, update, delete on public.mapas, public.mapas_na_mesa, public.posicoes_no_mapa to authenticated;

-- Só contas aprovadas (como em 0005).
do $$
declare t text;
begin
  foreach t in array array['mapas', 'mapas_na_mesa', 'posicoes_no_mapa'] loop
    execute format('drop policy if exists "só contas aprovadas" on public.%I', t);
    execute format(
      'create policy "só contas aprovadas" on public.%I as restrictive for all to authenticated
         using (privado.aprovado(auth.uid())) with check (privado.aprovado(auth.uid()))', t);
  end loop;
end $$;

-- Tempo real (respeita o RLS acima).
do $$
declare t text;
begin
  foreach t in array array['mapas_na_mesa', 'posicoes_no_mapa'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; when undefined_object then null;
    end;
  end loop;
end $$;
