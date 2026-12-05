-- Tomo · opções de regra da campanha e liberações do mestre.
-- O banco guarda só chaves de texto: quais opções e liberações existem é decisão de cada
-- sistema, no app (src/regras/sistemas.ts). Um sistema novo não precisa de coluna nova.

-- Opções de regra da campanha: {"chave": true}. Só o mestre muda (política "mestre altera").
alter table public.campanhas add column if not exists opcoes jsonb not null default '{}'::jsonb;
alter table public.campanhas drop constraint if exists campanhas_opcoes_objeto;
alter table public.campanhas add constraint campanhas_opcoes_objeto check (jsonb_typeof(opcoes) = 'object');

-- Um recado agora é XP, liberação de subida ou uma liberação com chave.
alter table public.ajustes_de_nivel add column if not exists liberacao text;
alter table public.ajustes_de_nivel drop constraint if exists ajustes_de_nivel_chave;
alter table public.ajustes_de_nivel add constraint ajustes_de_nivel_chave check (liberacao ~ '^[a-z0-9-]{1,40}$');
alter table public.ajustes_de_nivel drop constraint if exists ajustes_de_nivel_um_tipo;
alter table public.ajustes_de_nivel add constraint ajustes_de_nivel_um_tipo check (
  (xp is not null and xp between 1 and 1000000 and liberar is null and liberacao is null)
  or (xp is null and liberar is true and liberacao is null)
  or (xp is null and liberar is null and liberacao is not null)
);

-- O membro está com essa ficha vinculada nessa campanha? (security definer: membros tem RLS próprio.)
create or replace function privado.ficha_na_mesa(c uuid, u uuid, p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros where campanha_id = c and usuario = u and personagem_id = p)
$$;
revoke execute on function privado.ficha_na_mesa(uuid, uuid, text) from public, anon;
grant execute on function privado.ficha_na_mesa(uuid, uuid, text) to authenticated;

-- XP e subida continuam exigindo XP automático; a liberação com chave vale em qualquer campanha.
drop policy if exists "mestre deixa recado de nível" on public.ajustes_de_nivel;
create policy "mestre deixa recado de nível" on public.ajustes_de_nivel
  for insert to authenticated
  with check (
    privado.eh_mestre(campanha_id) and not aplicado
    and case
      when liberacao is null then privado.recado_de_nivel_vale(campanha_id, usuario, personagem_id)
      else privado.ficha_na_mesa(campanha_id, usuario, personagem_id)
    end
  );
