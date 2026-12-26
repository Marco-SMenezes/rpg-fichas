-- Tomo · A mesa passa a mostrar o retrato do personagem de cada jogador.
-- Só foto guardada na própria ficha (data URL): endereço de fora não sai daqui.
drop function if exists public.mesa_da_campanha(uuid);
create function public.mesa_da_campanha(c uuid)
returns table (
  usuario uuid, apelido text, personagem_id text, personagem_nome text,
  raca text, classe text, nivel int,
  sistema text, modelo_nome text,
  xp int, subida_liberada boolean, retrato text
)
language sql stable security definer set search_path = '' as $$
  select m.usuario, m.apelido, p.id,
         coalesce(p.dados ->> 'nome', p.dados -> 'ficha' ->> 'nome'),
         p.dados ->> 'racaId', p.dados ->> 'classeId',
         case when p.dados ->> 'nivel' ~ '^\d+$' then (p.dados ->> 'nivel')::int end,
         case when p.id is null then null else coalesce(p.dados ->> 'sistema', 'dnd5e') end,
         p.dados -> 'modelo' ->> 'nome',
         case when p.dados ->> 'xp' ~ '^\d{1,9}$' then (p.dados ->> 'xp')::int end,
         coalesce(p.dados ->> 'subidaLiberada' = 'true', false),
         case when p.dados ->> 'retrato' ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'
               and length(p.dados ->> 'retrato') < 1500000 then p.dados ->> 'retrato' end
  from public.membros m
  left join public.personagens p on p.id = m.personagem_id and not p.excluido
  where m.campanha_id = c and privado.eh_da_mesa(c)
  order by m.entrou_em
$$;

revoke execute on function public.mesa_da_campanha(uuid) from public, anon;
grant execute on function public.mesa_da_campanha(uuid) to authenticated;
