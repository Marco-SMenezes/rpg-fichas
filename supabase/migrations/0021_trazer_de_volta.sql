-- Tomo · trazer de volta. Com três falhas nos testes contra a morte e 0 PV a pessoa está morta no combate, e
-- qualquer pessoa da mesa (o mestre ou outro jogador) pode devolver 1 PV a ela. A função atualiza a linha na hora e
-- deixa um ajuste de +1 PV, que o aparelho da dona aplica na ficha (ela é a fonte da verdade da vida).
-- Só vale para quem está morto: não serve para curar quem está vivo nem para mexer em monstros.
-- Pode rodar mais de uma vez.
create or replace function public.trazer_de_volta(p uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not privado.aprovado(auth.uid()) then
    raise exception 'Conta aguardando aprovação';
  end if;
  if not privado.eh_da_mesa(privado.campanha_do_participante(p)) then
    raise exception 'Só quem está na mesa pode trazer alguém de volta' using errcode = '42501';
  end if;
  update public.participantes
    set pv = 1, morte_sucessos = 0, morte_falhas = 0
    where id = p and tipo = 'jogador' and coalesce(morte_falhas, 0) >= 3 and coalesce(pv, 0) = 0;
  if not found then
    raise exception 'Essa pessoa já não está morta';
  end if;
  insert into public.ajustes_de_vida (participante_id, delta) values (p, 1);
end;
$$;

revoke execute on function public.trazer_de_volta(uuid) from public, anon;
grant execute on function public.trazer_de_volta(uuid) to authenticated;
