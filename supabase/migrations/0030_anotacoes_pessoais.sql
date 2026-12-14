-- Tomo · anotações pessoais: pastas e anotações sem campanha (campanha_id nulo).
-- Pessoal é só de quem escreveu. Uma anotação solta pode ser ligada a uma campanha da pessoa (vira anotação da
-- campanha, com as regras de lá). Pode rodar mais de uma vez.

alter table public.pastas_anotacoes alter column campanha_id drop not null;
alter table public.anotacoes alter column campanha_id drop not null;

-- A nota solta passa a apontar para a campanha de verdade (antes só a pasta apontava).
alter table public.anotacoes drop constraint if exists anotacoes_campanha_fk;
alter table public.anotacoes add constraint anotacoes_campanha_fk
  foreign key (campanha_id) references public.campanhas (id) on delete cascade;

-- A chave composta antiga não vale com campanha nula (o banco a ignora): troca por chave simples na pasta
-- mais uma conferência de que a nota e a pasta são da mesma pessoa e da mesma campanha (ou ambas pessoais).
alter table public.anotacoes drop constraint if exists anotacoes_pasta_id_campanha_id_autor_fkey;
alter table public.anotacoes drop constraint if exists anotacoes_pasta_fk;
alter table public.anotacoes add constraint anotacoes_pasta_fk
  foreign key (pasta_id) references public.pastas_anotacoes (id) on delete cascade;

create or replace function privado.anotacao_confere_pasta() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  p public.pastas_anotacoes;
begin
  if new.pasta_id is null then return new; end if;
  select * into p from public.pastas_anotacoes where id = new.pasta_id;
  if not found or p.autor <> new.autor or p.campanha_id is distinct from new.campanha_id then
    raise exception 'a anotação e a pasta precisam ser da mesma pessoa e da mesma campanha' using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists anotacao_confere_pasta on public.anotacoes;
create trigger anotacao_confere_pasta before insert or update of pasta_id, campanha_id, autor on public.anotacoes
  for each row execute function privado.anotacao_confere_pasta();

-- Regras: pessoal só do autor; de campanha como antes.
drop policy if exists "mesa lê pastas" on public.pastas_anotacoes;
create policy "mesa lê pastas" on public.pastas_anotacoes for select to authenticated
  using (
    (campanha_id is null and autor = auth.uid())
    or (campanha_id is not null and privado.eh_da_mesa(campanha_id) and (autor = auth.uid() or compartilhada))
  );
drop policy if exists "mesa cria pasta" on public.pastas_anotacoes;
create policy "mesa cria pasta" on public.pastas_anotacoes for insert to authenticated
  with check (autor = auth.uid() and (campanha_id is null or privado.eh_da_mesa(campanha_id)));
drop policy if exists "autor altera pasta" on public.pastas_anotacoes;
create policy "autor altera pasta" on public.pastas_anotacoes for update to authenticated
  using (autor = auth.uid()) with check (autor = auth.uid() and (campanha_id is null or privado.eh_da_mesa(campanha_id)));
drop policy if exists "autor apaga pasta, mestre apaga compartilhada" on public.pastas_anotacoes;
create policy "autor apaga pasta, mestre apaga compartilhada" on public.pastas_anotacoes for delete to authenticated
  using (autor = auth.uid() or (campanha_id is not null and compartilhada and privado.eh_mestre(campanha_id)));

drop policy if exists "mesa lê notas" on public.anotacoes;
create policy "mesa lê notas" on public.anotacoes for select to authenticated
  using (
    (campanha_id is null and autor = auth.uid())
    or (
      campanha_id is not null and privado.eh_da_mesa(campanha_id)
      and (autor = auth.uid() or (pasta_id is null and compartilhada) or privado.pasta_compartilhada(pasta_id))
    )
  );
drop policy if exists "mesa cria nota" on public.anotacoes;
create policy "mesa cria nota" on public.anotacoes for insert to authenticated
  with check (autor = auth.uid() and (campanha_id is null or privado.eh_da_mesa(campanha_id)));
drop policy if exists "autor altera nota" on public.anotacoes;
create policy "autor altera nota" on public.anotacoes for update to authenticated
  using (autor = auth.uid()) with check (autor = auth.uid() and (campanha_id is null or privado.eh_da_mesa(campanha_id)));
drop policy if exists "autor apaga nota, mestre apaga compartilhada" on public.anotacoes;
create policy "autor apaga nota, mestre apaga compartilhada" on public.anotacoes for delete to authenticated
  using (
    autor = auth.uid()
    or (
      campanha_id is not null and privado.eh_mestre(campanha_id)
      and ((pasta_id is null and compartilhada) or privado.pasta_compartilhada(pasta_id))
    )
  );
