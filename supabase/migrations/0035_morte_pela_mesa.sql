-- Tomo · testes contra a morte marcados por qualquer pessoa da mesa.
-- Quem está a 0 PV (jogador, ou aliado criado pelo mestre) pode ter os sucessos e as falhas marcados por qualquer pessoa
-- da mesa, não só pelo dono. Aliado não tem dono: a linha muda e pronto (três sucessos o levantam com 1 PV). Jogador tem
-- ficha, que é a fonte da verdade: a linha muda na hora e fica um ajuste que o aparelho da dona aplica na ficha.
-- Pode rodar mais de uma vez.
alter table public.ajustes_de_vida add column if not exists morte_sucessos int check (morte_sucessos between 0 and 3);
alter table public.ajustes_de_vida add column if not exists morte_falhas int check (morte_falhas between 0 and 3);
alter table public.ajustes_de_vida drop constraint if exists ajustes_de_vida_um_tipo;
alter table public.ajustes_de_vida add constraint ajustes_de_vida_um_tipo check (
  (delta is not null and delta <> 0 and condicao is null and ligar is null and morte_sucessos is null and morte_falhas is null)
  or (delta is null and char_length(condicao) between 1 and 40 and ligar is not null and morte_sucessos is null and morte_falhas is null)
  or (delta is null and condicao is null and ligar is null and morte_sucessos is not null and morte_falhas is not null)
);

-- Passa a devolver também as marcas da morte (as chaves antigas continuam).
create or replace function public.pegar_ajuste_completo(a bigint)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare r jsonb;
begin
  update public.ajustes_de_vida set aplicado = true
  where id = a and not aplicado and privado.aprovado(auth.uid()) and privado.dono_do_participante(participante_id)
  returning jsonb_build_object('delta', delta, 'condicao', condicao, 'ligar', ligar, 'morte_sucessos', morte_sucessos, 'morte_falhas', morte_falhas) into r;
  return r;
end;
$$;

-- Marca os testes contra a morte de quem está a 0 PV. `volta` (20 natural) devolve 1 PV e zera as marcas.
create or replace function public.marcar_morte(p uuid, sucessos int, falhas int, volta boolean default false)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  linha public.participantes;
  s int := greatest(0, least(3, coalesce(sucessos, 0)));
  f int := greatest(0, least(3, coalesce(falhas, 0)));
begin
  if not privado.aprovado(auth.uid()) then
    raise exception 'Conta aguardando aprovação';
  end if;
  if not privado.eh_da_mesa(privado.campanha_do_participante(p)) then
    raise exception 'Só quem está na mesa marca os testes contra a morte' using errcode = '42501';
  end if;
  select * into linha from public.participantes where id = p and tipo = 'jogador';
  if not found or coalesce(linha.pv, 0) <> 0 or coalesce(linha.morte_falhas, 0) >= 3 then
    raise exception 'Essa pessoa não está morrendo';
  end if;
  if volta or (f < 3 and s >= 3) then
    -- Aliado levanta na hora; jogador, pelo ajuste de +1 PV (a ficha zera os testes ao sair de 0 PV).
    update public.participantes set pv = 1, morte_sucessos = 0, morte_falhas = 0 where id = p;
    if linha.usuario is not null then
      insert into public.ajustes_de_vida (participante_id, delta) values (p, 1);
    end if;
  else
    update public.participantes set morte_sucessos = s, morte_falhas = f where id = p;
    if linha.usuario is not null then
      insert into public.ajustes_de_vida (participante_id, morte_sucessos, morte_falhas) values (p, s, f);
    end if;
  end if;
end;
$$;

-- Trazer de volta: aliado (sem dona) levanta só na linha; o ajuste de +1 PV é para a ficha de quem tem dona.
create or replace function public.trazer_de_volta(p uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare dona uuid;
begin
  if not privado.aprovado(auth.uid()) then
    raise exception 'Conta aguardando aprovação';
  end if;
  if not privado.eh_da_mesa(privado.campanha_do_participante(p)) then
    raise exception 'Só quem está na mesa pode trazer alguém de volta' using errcode = '42501';
  end if;
  update public.participantes
    set pv = 1, morte_sucessos = 0, morte_falhas = 0
    where id = p and tipo = 'jogador' and coalesce(morte_falhas, 0) >= 3 and coalesce(pv, 0) = 0
    returning usuario into dona;
  if not found then
    raise exception 'Essa pessoa já não está morta';
  end if;
  if dona is not null then
    insert into public.ajustes_de_vida (participante_id, delta) values (p, 1);
  end if;
end;
$$;

revoke execute on function public.marcar_morte(uuid, int, int, boolean), public.pegar_ajuste_completo(bigint), public.trazer_de_volta(uuid) from public, anon;
grant execute on function public.marcar_morte(uuid, int, int, boolean), public.pegar_ajuste_completo(bigint), public.trazer_de_volta(uuid) to authenticated;
