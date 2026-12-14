-- Tomo · anotações da campanha, organizadas em pastas.
-- Qualquer pessoa da mesa (mestre ou jogador) cria pastas e notas. A pasta é só de quem criou
-- ou fica compartilhada: aí a mesa toda lê, mas só o autor edita (o mestre pode apagar).
-- Pode rodar mais de uma vez.

create table if not exists public.pastas_anotacoes (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas (id) on delete cascade,
  autor uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 60),
  compartilhada boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (id, campanha_id, autor)
);
create index if not exists pastas_anotacoes_campanha_idx on public.pastas_anotacoes (campanha_id);

-- A nota é sempre da mesma campanha e do mesmo autor da pasta onde está.
create table if not exists public.anotacoes (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null,
  autor uuid not null default auth.uid(),
  pasta_id uuid not null,
  titulo text not null default '' check (char_length(titulo) <= 80),
  texto text not null default '' constraint anotacoes_texto_tamanho check (char_length(texto) <= 20000),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  foreign key (pasta_id, campanha_id, autor) references public.pastas_anotacoes (id, campanha_id, autor) on delete cascade
);
create index if not exists anotacoes_pasta_idx on public.anotacoes (pasta_id);

-- Compartilhada? (função à parte para as regras não se consultarem em laço)
create or replace function privado.pasta_compartilhada(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select compartilhada from public.pastas_anotacoes where id = p), false)
$$;

alter table public.pastas_anotacoes enable row level security;
alter table public.anotacoes enable row level security;

drop policy if exists "mesa lê pastas" on public.pastas_anotacoes;
create policy "mesa lê pastas" on public.pastas_anotacoes for select to authenticated
  using (privado.eh_da_mesa(campanha_id) and (autor = auth.uid() or compartilhada));
drop policy if exists "mesa cria pasta" on public.pastas_anotacoes;
create policy "mesa cria pasta" on public.pastas_anotacoes for insert to authenticated
  with check (autor = auth.uid() and privado.eh_da_mesa(campanha_id));
drop policy if exists "autor altera pasta" on public.pastas_anotacoes;
create policy "autor altera pasta" on public.pastas_anotacoes for update to authenticated
  using (autor = auth.uid()) with check (autor = auth.uid() and privado.eh_da_mesa(campanha_id));
drop policy if exists "autor apaga pasta, mestre apaga compartilhada" on public.pastas_anotacoes;
create policy "autor apaga pasta, mestre apaga compartilhada" on public.pastas_anotacoes for delete to authenticated
  using (autor = auth.uid() or (compartilhada and privado.eh_mestre(campanha_id)));

drop policy if exists "mesa lê notas" on public.anotacoes;
create policy "mesa lê notas" on public.anotacoes for select to authenticated
  using (privado.eh_da_mesa(campanha_id) and (autor = auth.uid() or privado.pasta_compartilhada(pasta_id)));
drop policy if exists "mesa cria nota" on public.anotacoes;
create policy "mesa cria nota" on public.anotacoes for insert to authenticated
  with check (autor = auth.uid() and privado.eh_da_mesa(campanha_id));
drop policy if exists "autor altera nota" on public.anotacoes;
create policy "autor altera nota" on public.anotacoes for update to authenticated
  using (autor = auth.uid()) with check (autor = auth.uid() and privado.eh_da_mesa(campanha_id));
drop policy if exists "autor apaga nota, mestre apaga compartilhada" on public.anotacoes;
create policy "autor apaga nota, mestre apaga compartilhada" on public.anotacoes for delete to authenticated
  using (autor = auth.uid() or (privado.pasta_compartilhada(pasta_id) and privado.eh_mestre(campanha_id)));

-- Só contas aprovadas, como no resto do app.
drop policy if exists "só contas aprovadas" on public.pastas_anotacoes;
create policy "só contas aprovadas" on public.pastas_anotacoes as restrictive for all to authenticated
  using (privado.aprovado(auth.uid())) with check (privado.aprovado(auth.uid()));
drop policy if exists "só contas aprovadas" on public.anotacoes;
create policy "só contas aprovadas" on public.anotacoes as restrictive for all to authenticated
  using (privado.aprovado(auth.uid())) with check (privado.aprovado(auth.uid()));
