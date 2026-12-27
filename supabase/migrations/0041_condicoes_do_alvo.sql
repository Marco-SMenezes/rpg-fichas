-- Vantagem contra alvo caído, atordoado etc.: quem vai atacar um monstro precisa saber dessas condições, que se veem na
-- mesa. A função devolve só as que mudam o ataque; a vida, a CA, o bloco e as outras condições continuam só com o mestre.
create or replace function public.condicoes_do_alvo(alvo uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select array(
    select x
    from public.segredos_do_combate s, unnest(s.condicoes) with ordinality as u(x, n)
    where s.participante_id = p.id
      and x = any (array['Atordoado', 'Caído', 'Cego', 'Impedido', 'Inconsciente', 'Invisível', 'Paralisado', 'Petrificado'])
    order by n
  )
  from public.participantes p
  join public.combates c on c.id = p.combate_id
  where p.id = alvo and p.tipo = 'monstro' and privado.aprovado(auth.uid()) and privado.eh_da_mesa(c.campanha_id)
$$;

revoke execute on function public.condicoes_do_alvo(uuid) from public, anon;
grant execute on function public.condicoes_do_alvo(uuid) to authenticated;
