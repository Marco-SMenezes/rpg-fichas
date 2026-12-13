-- Tomo · capa do livro da campanha: estilo e cor, escolhidos pelo mestre e vistos por toda a mesa.
-- Quem altera a campanha já é só o mestre (política de update); a mesa lê pela política de select.
alter table public.campanhas add column if not exists capa_estilo text not null default 'pano';
alter table public.campanhas add column if not exists capa_matiz smallint;

alter table public.campanhas drop constraint if exists campanhas_capa_estilo_valido;
alter table public.campanhas add constraint campanhas_capa_estilo_valido check (capa_estilo in ('pano', 'couro'));
alter table public.campanhas drop constraint if exists campanhas_capa_matiz_valido;
-- Nulo = cor automática, pelo nome da campanha.
alter table public.campanhas add constraint campanhas_capa_matiz_valido check (capa_matiz is null or capa_matiz between 0 and 359);
