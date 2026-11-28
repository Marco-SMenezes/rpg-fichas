-- Tomo · aliados criados pelo mestre em "Meus personagens" entram no combate com a vida visível à mesa.
-- Um aliado não tem ficha nem dono: é uma linha de jogador sem personagem_id e sem usuario (jogador de verdade
-- sempre tem usuario), então não precisa de coluna nova para ser reconhecido. A vida e a CA ficam na linha
-- (a mesa vê, e o mestre as controla); o bloco de estatísticas fica no segredo, que só o mestre lê.
-- Como adicionar_monstros (0012/0013): tudo ou nada, com as regras de quem chama (security invoker), então só o
-- mestre consegue. Pode rodar mais de uma vez.
create or replace function public.adicionar_aliados(c uuid, aliados jsonb)
returns void language plpgsql volatile security invoker set search_path = '' as $$
declare
  a jsonb;
  novo uuid;
begin
  for a in select * from jsonb_array_elements(aliados) loop
    insert into public.participantes (combate_id, tipo, nome, resumo, foto, desempate, pv, pv_max, pv_temp, ca)
    values (c, 'jogador', a ->> 'nome', coalesce(a ->> 'resumo', ''), a ->> 'foto', coalesce((a ->> 'desempate')::int, 0),
            (a ->> 'pv')::int, (a ->> 'pv_max')::int, 0, coalesce((a ->> 'ca')::int, 10))
    returning id into novo;
    insert into public.segredos_do_combate (participante_id, pv, pv_max, pv_temp, ca, monstro)
    values (novo, (a ->> 'pv')::int, (a ->> 'pv_max')::int, 0, coalesce((a ->> 'ca')::int, 10), coalesce(a -> 'monstro', '{}'::jsonb));
  end loop;
end;
$$;
revoke execute on function public.adicionar_aliados(uuid, jsonb) from public, anon;
grant execute on function public.adicionar_aliados(uuid, jsonb) to authenticated;
