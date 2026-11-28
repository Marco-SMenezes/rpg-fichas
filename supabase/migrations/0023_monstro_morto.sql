-- Tomo · monstro morto à vista da mesa.
-- Pela regra, monstro com 0 PV morre (sem testes contra a morte). A vida dele é segredo do mestre, então a linha
-- pública ganha só um "morto" (sim ou não), sem revelar quanto de vida tinha. Quem decide é o banco: sempre que a
-- vida do segredo muda, o gatilho põe morto = (PV + PV temporário = 0). O mestre traz de volta dando PV.
-- O gatilho é security definer (como os do histórico, 0018) para ser o único caminho que grava a marca; a linha
-- de jogador nunca a usa (jogador morre pelos testes contra a morte, 0015/0021). Pode rodar mais de uma vez.
alter table public.participantes add column if not exists morto boolean not null default false;
alter table public.participantes drop constraint if exists participantes_morto_so_monstro;
alter table public.participantes add constraint participantes_morto_so_monstro check (tipo = 'monstro' or not morto);

create or replace function privado.marcar_monstro_morto() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.participantes
    set morto = (new.pv + new.pv_temp <= 0)
    where id = new.participante_id and tipo = 'monstro' and morto is distinct from (new.pv + new.pv_temp <= 0);
  return null;
end;
$$;
revoke execute on function privado.marcar_monstro_morto() from public, anon;

drop trigger if exists marcar_morto on public.segredos_do_combate;
create trigger marcar_morto after insert or update of pv, pv_temp on public.segredos_do_combate
  for each row execute function privado.marcar_monstro_morto();

-- Monstros que já estavam com 0 PV antes desta migração.
update public.participantes pa set morto = true
  from public.segredos_do_combate s
  where s.participante_id = pa.id and pa.tipo = 'monstro' and not pa.morto and s.pv + s.pv_temp <= 0;
