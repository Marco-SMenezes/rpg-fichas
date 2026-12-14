-- Tomo · imagens e mapas dentro das anotações: foto reduzida no aparelho, em data URL (como a imagem da campanha).
-- Quem lê a anotação lê as imagens dela; só o autor da anotação acrescenta e só ele apaga. Até 12 por anotação.
-- Pode rodar mais de uma vez.

create table if not exists public.anotacoes_imagens (
  id uuid primary key default gen_random_uuid(),
  anotacao_id uuid not null references public.anotacoes (id) on delete cascade,
  autor uuid not null default auth.uid() references auth.users (id) on delete cascade,
  imagem text not null constraint anotacoes_imagens_valida
    check (imagem ~ '^data:image/(jpeg|png|webp);base64,' and char_length(imagem) <= 400000),
  legenda text not null default '' check (char_length(legenda) <= 80),
  criado_em timestamptz not null default now()
);
create index if not exists anotacoes_imagens_anotacao_idx on public.anotacoes_imagens (anotacao_id);

alter table public.anotacoes_imagens enable row level security;

-- A subconsulta em "anotacoes" já passa pelas regras de leitura de lá: quem não lê a nota não lê a imagem.
drop policy if exists "lê imagens de quem lê a nota" on public.anotacoes_imagens;
create policy "lê imagens de quem lê a nota" on public.anotacoes_imagens for select to authenticated
  using (exists (select 1 from public.anotacoes a where a.id = anotacao_id));
drop policy if exists "autor acrescenta imagem" on public.anotacoes_imagens;
create policy "autor acrescenta imagem" on public.anotacoes_imagens for insert to authenticated
  with check (autor = auth.uid() and exists (select 1 from public.anotacoes a where a.id = anotacao_id and a.autor = auth.uid()));
drop policy if exists "autor apaga imagem" on public.anotacoes_imagens;
create policy "autor apaga imagem" on public.anotacoes_imagens for delete to authenticated
  using (autor = auth.uid());

drop policy if exists "só contas aprovadas" on public.anotacoes_imagens;
create policy "só contas aprovadas" on public.anotacoes_imagens as restrictive for all to authenticated
  using (privado.aprovado(auth.uid())) with check (privado.aprovado(auth.uid()));

create or replace function privado.limita_imagens_da_anotacao() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.anotacoes_imagens where anotacao_id = new.anotacao_id) >= 12 then
    raise exception 'Limite de 12 imagens por anotação.' using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists limita_imagens_da_anotacao on public.anotacoes_imagens;
create trigger limita_imagens_da_anotacao before insert on public.anotacoes_imagens
  for each row execute function privado.limita_imagens_da_anotacao();
