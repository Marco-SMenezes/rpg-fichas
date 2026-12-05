-- Tomo · XP automático da campanha (D&D 5e) e recados de nível.
-- O mestre liga a opção na campanha (e ela nunca mais desliga). Com ela ligada, o mestre
-- deixa recados de XP ou de "liberar subida" para um membro; o aparelho do dono da ficha
-- aplica na ficha, salva e só então confirma (confirmar_ajuste_de_nivel).

alter table public.campanhas add column if not exists xp_automatico boolean not null default false;
alter table public.campanhas drop constraint if exists campanhas_xp_so_dnd5e;
alter table public.campanhas add constraint campanhas_xp_so_dnd5e check (not xp_automatico or sistema = 'dnd5e');

-- Ligado não desliga: nem o mestre, nem por API.
create or replace function privado.xp_so_liga() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.xp_automatico and not new.xp_automatico then
    raise exception 'o XP automático não desliga';
  end if;
  return new;
end;
$$;
drop trigger if exists xp_so_liga on public.campanhas;
create trigger xp_so_liga before update on public.campanhas
  for each row execute function privado.xp_so_liga();

-- Recados de nível: presos à campanha e ao membro (não somem ao encerrar o combate).
create table if not exists public.ajustes_de_nivel (
  id bigint generated always as identity primary key,
  campanha_id uuid not null references public.campanhas (id) on delete cascade,
  usuario uuid not null,
  personagem_id text not null,
  xp int,
  liberar boolean,
  aplicado boolean not null default false,
  criado_em timestamptz not null default now()
);
alter table public.ajustes_de_nivel drop constraint if exists ajustes_de_nivel_um_tipo;
alter table public.ajustes_de_nivel add constraint ajustes_de_nivel_um_tipo check (
  (xp is not null and xp between 1 and 1000000 and liberar is null) or (xp is null and liberar is true)
);
create index if not exists ajustes_de_nivel_pendentes_idx on public.ajustes_de_nivel (usuario) where not aplicado;
create index if not exists ajustes_de_nivel_campanha_idx on public.ajustes_de_nivel (campanha_id);

-- A campanha tem XP automático e o membro está com essa ficha vinculada? (as tabelas
-- consultadas têm RLS próprio, por isso a função é security definer.)
create or replace function privado.recado_de_nivel_vale(c uuid, u uuid, p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.campanhas where id = c and xp_automatico)
     and exists (select 1 from public.membros where campanha_id = c and usuario = u and personagem_id = p)
$$;
revoke execute on function privado.recado_de_nivel_vale(uuid, uuid, text) from public, anon;
grant execute on function privado.recado_de_nivel_vale(uuid, uuid, text) to authenticated;

alter table public.ajustes_de_nivel enable row level security;
revoke all on public.ajustes_de_nivel from anon;
grant select, insert on public.ajustes_de_nivel to authenticated;
drop policy if exists "mestre deixa recado de nível" on public.ajustes_de_nivel;
create policy "mestre deixa recado de nível" on public.ajustes_de_nivel
  for insert to authenticated
  with check (privado.eh_mestre(campanha_id) and not aplicado and privado.recado_de_nivel_vale(campanha_id, usuario, personagem_id));
drop policy if exists "mestre e dono veem recados de nível" on public.ajustes_de_nivel;
create policy "mestre e dono veem recados de nível" on public.ajustes_de_nivel
  for select to authenticated
  using (privado.eh_mestre(campanha_id) or usuario = auth.uid());

-- Só contas aprovadas (como em 0005 e 0010).
drop policy if exists "só contas aprovadas" on public.ajustes_de_nivel;
create policy "só contas aprovadas" on public.ajustes_de_nivel as restrictive for all to authenticated
  using (privado.aprovado(auth.uid())) with check (privado.aprovado(auth.uid()));

-- A dona confirma depois de salvar na ficha. Confirmar de novo (ou o recado de outra pessoa) não faz nada.
create or replace function public.confirmar_ajuste_de_nivel(a bigint)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.ajustes_de_nivel n set aplicado = true
  where n.id = a and n.usuario = auth.uid() and privado.aprovado(auth.uid())
    and exists (select 1 from public.membros m where m.campanha_id = n.campanha_id and m.usuario = auth.uid());
end;
$$;
revoke execute on function public.confirmar_ajuste_de_nivel(bigint) from public, anon;
grant execute on function public.confirmar_ajuste_de_nivel(bigint) to authenticated;

-- Tempo real (respeita o RLS acima).
do $$
begin
  alter publication supabase_realtime add table public.ajustes_de_nivel;
exception when duplicate_object then null; when undefined_object then null;
end $$;

-- A mesa passa a mostrar XP e liberação lidos da ficha.
drop function if exists public.mesa_da_campanha(uuid);
create function public.mesa_da_campanha(c uuid)
returns table (
  usuario uuid, apelido text, personagem_id text, personagem_nome text,
  raca text, classe text, nivel int,
  sistema text, modelo_nome text,
  xp int, subida_liberada boolean
)
language sql stable security definer set search_path = '' as $$
  select m.usuario, m.apelido, p.id,
         coalesce(p.dados ->> 'nome', p.dados -> 'ficha' ->> 'nome'),
         p.dados ->> 'racaId', p.dados ->> 'classeId',
         case when p.dados ->> 'nivel' ~ '^\d+$' then (p.dados ->> 'nivel')::int end,
         case when p.id is null then null else coalesce(p.dados ->> 'sistema', 'dnd5e') end,
         p.dados -> 'modelo' ->> 'nome',
         case when p.dados ->> 'xp' ~ '^\d{1,9}$' then (p.dados ->> 'xp')::int end,
         coalesce(p.dados ->> 'subidaLiberada' = 'true', false)
  from public.membros m
  left join public.personagens p on p.id = m.personagem_id and not p.excluido
  where m.campanha_id = c and privado.eh_da_mesa(c)
  order by m.entrou_em
$$;

revoke execute on function public.mesa_da_campanha(uuid) from public, anon;
grant execute on function public.mesa_da_campanha(uuid) to authenticated;
