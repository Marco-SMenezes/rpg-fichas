-- Tomo · etiqueta (com cor) das anotações: NPC, Local, Missão ou Item. Opcional; vale só para quem lê a anotação.
-- As regras de acesso que já existem (autor altera, mesa lê) cobrem a coluna nova. Pode rodar mais de uma vez.

alter table public.anotacoes add column if not exists etiqueta text;
alter table public.anotacoes drop constraint if exists anotacoes_etiqueta_valida;
alter table public.anotacoes add constraint anotacoes_etiqueta_valida
  check (etiqueta is null or etiqueta in ('npc', 'local', 'missao', 'item'));
