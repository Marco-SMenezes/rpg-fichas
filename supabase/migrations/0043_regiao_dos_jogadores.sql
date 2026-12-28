-- Tomo · mapa de região para os jogadores. O mapa inteiro continua só do mestre (0038); aqui fica a vista que
-- ele liberou, já filtrada no aparelho dele (lugar não revelado não sai de lá). Pode rodar mais de uma vez.

create table if not exists public.regioes_dos_jogadores (
  mapa_id uuid primary key references public.mapas (id) on delete cascade,
  campanha_id uuid not null references public.campanhas (id) on delete cascade,
  nome text not null constraint regioes_nome_valido check (char_length(btrim(nome)) between 1 and 80),
  dados jsonb not null
    constraint regioes_dados_validos check (jsonb_typeof(dados) = 'object' and char_length(dados::text) <= 100000)
);
create index if not exists regioes_dos_jogadores_campanha_idx on public.regioes_dos_jogadores (campanha_id);

alter table public.regioes_dos_jogadores enable row level security;
drop policy if exists "mesa vê a região liberada" on public.regioes_dos_jogadores;
create policy "mesa vê a região liberada" on public.regioes_dos_jogadores
  for select to authenticated using (privado.eh_da_mesa(campanha_id));
drop policy if exists "mestre libera a região" on public.regioes_dos_jogadores;
create policy "mestre libera a região" on public.regioes_dos_jogadores
  for all to authenticated
  using (privado.eh_mestre(campanha_id))
  with check (
    privado.eh_mestre(campanha_id)
    and exists (select 1 from public.mapas m where m.id = mapa_id and m.campanha_id = regioes_dos_jogadores.campanha_id)
  );

drop policy if exists "só contas aprovadas" on public.regioes_dos_jogadores;
create policy "só contas aprovadas" on public.regioes_dos_jogadores as restrictive for all to authenticated
  using (privado.aprovado(auth.uid())) with check (privado.aprovado(auth.uid()));

revoke all on public.regioes_dos_jogadores from anon;
grant select, insert, update, delete on public.regioes_dos_jogadores to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.regioes_dos_jogadores;
exception when duplicate_object then null; when undefined_object then null;
end $$;
