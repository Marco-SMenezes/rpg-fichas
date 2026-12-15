-- Tomo · mostrar a data por anotação: cada anotação diz se a data aparece nela, na lista.
-- Padrão ligado. As regras de acesso que já existem (autor altera) cobrem a coluna nova. Pode rodar mais de uma vez.

alter table public.anotacoes add column if not exists mostrar_data boolean not null default true;
