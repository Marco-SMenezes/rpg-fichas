-- Tomo · anotações soltas: uma anotação pode ficar fora de qualquer pasta.
-- Sem pasta, ela é só de quem escreveu, a não ser que o autor a compartilhe com a mesa (coluna "compartilhada").
-- Dentro de uma pasta, quem manda continua sendo a pasta. Pode rodar mais de uma vez.

alter table public.anotacoes alter column pasta_id drop not null;
alter table public.anotacoes add column if not exists compartilhada boolean not null default false;

drop policy if exists "mesa lê notas" on public.anotacoes;
create policy "mesa lê notas" on public.anotacoes for select to authenticated
  using (
    privado.eh_da_mesa(campanha_id)
    and (autor = auth.uid() or (pasta_id is null and compartilhada) or privado.pasta_compartilhada(pasta_id))
  );
drop policy if exists "autor apaga nota, mestre apaga compartilhada" on public.anotacoes;
create policy "autor apaga nota, mestre apaga compartilhada" on public.anotacoes for delete to authenticated
  using (
    autor = auth.uid()
    or (privado.eh_mestre(campanha_id) and ((pasta_id is null and compartilhada) or privado.pasta_compartilhada(pasta_id)))
  );
