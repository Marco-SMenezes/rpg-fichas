-- Tomo · dados dos livros (subclasses, magias, talentos…) guardados no banco, não no código público.
-- Só contas aprovadas leem. Ninguém grava pelo app: o dono carrega os dados pelo painel do Supabase.
-- O site baixa só os livros ligados na campanha e guarda no aparelho, uma vez por versão.
-- Pode rodar mais de uma vez.
create table if not exists public.livros_dados (
  livro text not null check (livro ~ '^[a-z0-9-]{1,20}$'),
  versao integer not null check (versao > 0),
  dados jsonb not null,
  atualizado_em timestamptz not null default now(),
  primary key (livro, versao)
);

alter table public.livros_dados enable row level security;

revoke all on public.livros_dados from public, anon, authenticated;
grant select on public.livros_dados to authenticated;

drop policy if exists "contas aprovadas leem" on public.livros_dados;
create policy "contas aprovadas leem" on public.livros_dados
  for select to authenticated using (privado.aprovado(auth.uid()));
